import { Router } from "express";
import argon2 from "argon2";
import { z } from "zod";
import { prisma } from "../db.js";
import { storageUsage } from "./resumes.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { body, query } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { AppError, conflict, notFound, ok, wrap } from "../utils/errors.js";
import { audit } from "../utils/audit.js";
import { adminCreateUserSchema, assignSchema, referenceImportSchema, roleSchema, sectionSchema, statusSchema } from "../validators/index.js";

export const adminRouter = Router();
adminRouter.use(authenticate, requireRole("ADMIN"));

const userSelect = { id: true, name: true, email: true, role: true, status: true, createdAt: true, emailVerifiedAt: true } as const;

async function ensureProfile(userId: string, role: string, section?: string) {
  if (role === "STUDENT") await prisma.studentProfile.upsert({ where: { userId }, update: section ? { section } : {}, create: { userId, section } });
  if (role === "TEACHER") await prisma.teacherProfile.upsert({ where: { userId }, update: {}, create: { userId } });
}
async function adminCount() { return prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE", deletedAt: null } }); }

adminRouter.get("/dashboard", wrap(async (_req, res) => {
  const [byRole, disabled, resumes, interviews, paths, refsTotal, refsVerified, fbTotal, fbHelpful, recentSignups] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], where: { deletedAt: null }, _count: true }),
    prisma.user.count({ where: { status: "DISABLED", deletedAt: null } }),
    prisma.resume.count({ where: { deletedAt: null } }),
    prisma.interviewSession.count(),
    prisma.learningPath.count(),
    prisma.admissionReference.count(),
    prisma.admissionReference.count({ where: { verified: true } }),
    prisma.aiFeedback.count(),
    prisma.aiFeedback.count({ where: { helpful: true } }),
    prisma.user.count({ where: { createdAt: { gt: new Date(Date.now() - 30 * 86_400_000) }, deletedAt: null } }),
  ]);
  let aiStatus: unknown = { status: "unreachable" };
  try { aiStatus = await ai.health(); } catch { /* reported as unreachable */ }
  ok(res, {
    users: { byRole: Object.fromEntries(byRole.map((r) => [r.role, r._count])), disabled, newLast30Days: recentSignups },
    usage: { resumesUploaded: resumes, interviewSessions: interviews, learningPaths: paths },
    knowledge: { totalReferences: refsTotal, verifiedReferences: refsVerified },
    feedback: { total: fbTotal, helpfulRate: fbTotal ? Math.round((fbHelpful / fbTotal) * 1000) / 10 : null },
    storage: await storageUsage(),
    aiService: aiStatus,
  });
}));

adminRouter.get("/users", wrap(async (req, res) => {
  const q = query(req, z.object({ search: z.string().trim().max(100).optional(), role: z.enum(["STUDENT", "TEACHER", "ADMIN"]).optional(), status: z.enum(["ACTIVE", "DISABLED"]).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25) }));
  const where = { deletedAt: null, ...(q.role && { role: q.role }), ...(q.status && { status: q.status }), ...(q.search && { OR: [{ name: { contains: q.search, mode: "insensitive" as const } }, { email: { contains: q.search, mode: "insensitive" as const } }] }) };
  const [total, users] = await Promise.all([prisma.user.count({ where }), prisma.user.findMany({ where, select: userSelect, orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize })]);
  ok(res, { total, page: q.page, pageSize: q.pageSize, users });
}));

adminRouter.post("/users", wrap(async (req, res) => {
  const d = body(req, adminCreateUserSchema);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw conflict("An account with this email already exists");
  const user = await prisma.user.create({ data: { name: d.name, email: d.email, role: d.role, passwordHash: await argon2.hash(d.password, { type: argon2.argon2id }), emailVerifiedAt: new Date() }, select: userSelect });
  await ensureProfile(user.id, d.role, d.section);
  await audit(req, req.user!.id, "admin.create_user", "user", user.id, { role: d.role });
  ok(res, user, 201);
}));

adminRouter.put("/users/:id/role", wrap(async (req, res) => {
  const { role } = body(req, roleSchema);
  const target = await prisma.user.findFirst({ where: { id: req.params.id, deletedAt: null } });
  if (!target) throw notFound("User not found");
  if (target.id === req.user!.id) throw new AppError(400, "SELF_CHANGE", "You cannot change your own role");
  if (target.role === "ADMIN" && role !== "ADMIN" && (await adminCount()) <= 1) throw new AppError(400, "LAST_ADMIN", "At least one active admin is required");
  const user = await prisma.user.update({ where: { id: target.id }, data: { role }, select: userSelect });
  await ensureProfile(user.id, role);
  await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(req, req.user!.id, "admin.change_role", "user", user.id, { from: target.role, to: role });
  ok(res, user);
}));

adminRouter.patch("/users/:id/status", wrap(async (req, res) => {
  const { status } = body(req, statusSchema);
  const target = await prisma.user.findFirst({ where: { id: req.params.id, deletedAt: null } });
  if (!target) throw notFound("User not found");
  if (target.id === req.user!.id) throw new AppError(400, "SELF_CHANGE", "You cannot change your own status");
  if (status === "DISABLED" && target.role === "ADMIN" && (await adminCount()) <= 1) throw new AppError(400, "LAST_ADMIN", "At least one active admin is required");
  const user = await prisma.user.update({ where: { id: target.id }, data: { status }, select: userSelect });
  if (status === "DISABLED") await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(req, req.user!.id, status === "DISABLED" ? "admin.disable_user" : "admin.reactivate_user", "user", user.id);
  ok(res, user);
}));

adminRouter.put("/students/:userId/section", wrap(async (req, res) => {
  const { section } = body(req, sectionSchema);
  const p = await prisma.studentProfile.findUnique({ where: { userId: req.params.userId } });
  if (!p) throw notFound("Student not found");
  await prisma.studentProfile.update({ where: { id: p.id }, data: { section } });
  await audit(req, req.user!.id, "admin.set_section", "student", p.id, { section });
  ok(res, { section });
}));

adminRouter.post("/assignments", wrap(async (req, res) => {
  const { teacherUserId, studentUserId } = body(req, assignSchema);
  const [t, s] = await Promise.all([prisma.teacherProfile.findUnique({ where: { userId: teacherUserId } }), prisma.studentProfile.findUnique({ where: { userId: studentUserId } })]);
  if (!t || !s) throw notFound("Teacher or student not found");
  const a = await prisma.teacherStudentAssignment.upsert({ where: { teacherId_studentId: { teacherId: t.id, studentId: s.id } }, update: {}, create: { teacherId: t.id, studentId: s.id } });
  await audit(req, req.user!.id, "admin.assign_student", "assignment", a.id, { teacherUserId, studentUserId });
  ok(res, a, 201);
}));

adminRouter.delete("/assignments", wrap(async (req, res) => {
  const { teacherUserId, studentUserId } = body(req, assignSchema);
  const [t, s] = await Promise.all([prisma.teacherProfile.findUnique({ where: { userId: teacherUserId } }), prisma.studentProfile.findUnique({ where: { userId: studentUserId } })]);
  if (!t || !s) throw notFound("Teacher or student not found");
  await prisma.teacherStudentAssignment.deleteMany({ where: { teacherId: t.id, studentId: s.id } });
  await audit(req, req.user!.id, "admin.unassign_student", "assignment", undefined, { teacherUserId, studentUserId });
  ok(res, { removed: true });
}));

adminRouter.get("/audit-logs", wrap(async (req, res) => {
  const q = query(req, z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(30) }));
  const [total, logs] = await Promise.all([prisma.auditLog.count(), prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: { actor: { select: { name: true, email: true } } } })]);
  ok(res, { total, logs: logs.map((l) => ({ id: l.id, time: l.createdAt, actor: l.actor?.name ?? "System", action: l.action, resource: `${l.resourceType}${l.resourceId ? `:${l.resourceId}` : ""}`, ip: l.ip, metadata: l.metadata })) });
}));

// ---- admission / knowledge reference data
adminRouter.get("/admission-references", wrap(async (_req, res) => {
  ok(res, await prisma.admissionReference.findMany({ orderBy: [{ state: "asc" }, { collegeName: "asc" }] }));
}));

adminRouter.post("/admission-references/import", wrap(async (req, res) => {
  const { rows } = body(req, referenceImportSchema);
  let created = 0, updated = 0;
  // L-5: all-or-nothing, so a failing row cannot leave a half-imported table.
  await prisma.$transaction(async (tx) => {
    for (const r of rows) {
      const key = { collegeName_course_exam: { collegeName: r.collegeName, course: r.course, exam: r.exam } };
      const data = { ...r, retrievedOn: r.retrievedOn ? new Date(r.retrievedOn) : null };
      const exists = await tx.admissionReference.findUnique({ where: key });
      await tx.admissionReference.upsert({ where: key, update: data, create: data });
      if (exists) updated++;
      else created++;
    }
  }, { timeout: 60_000 });
  await audit(req, req.user!.id, "admin.import_references", "admission_reference", undefined, { created, updated });
  ok(res, { created, updated });
}));
