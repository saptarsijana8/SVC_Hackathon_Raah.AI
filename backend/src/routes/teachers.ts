import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { body } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { attendanceSummary, pct, performancePayload, summariseSubjects, supportSignal } from "../services/academics.js";
import { AppError, notFound, ok, wrap } from "../utils/errors.js";
import { assessmentSchema, assessmentUpdateSchema, attendanceSchema, importRowsSchema, teacherFeedbackSchema } from "../validators/index.js";

export const teachersRouter = Router();
teachersRouter.use(authenticate, requireRole("TEACHER"));

async function teacherProfileId(userId: string) {
  const t = await prisma.teacherProfile.findUnique({ where: { userId } });
  if (!t) throw new AppError(403, "FORBIDDEN", "No teacher profile is attached to this account");
  return t.id;
}
/** Resource-level authorisation: a teacher may only touch students assigned to them. */
async function assertAssigned(userId: string, studentProfileId: string) {
  const teacherId = await teacherProfileId(userId);
  const link = await prisma.teacherStudentAssignment.findUnique({ where: { teacherId_studentId: { teacherId, studentId: studentProfileId } } });
  if (!link) throw notFound("Student not found"); // 404 rather than 403 so IDs of other classes aren't revealed
  return teacherId;
}

type RosterStudent = { id: string; section: string | null; stream: string | null; user: { id: string; name: string; email: string } };
/** E-1: two queries for the whole class (grouped in memory) instead of two per student. */
async function rosterRows(students: RosterStudent[]) {
  const ids = students.map((s) => s.id);
  const [assessments, attendance] = ids.length ? await Promise.all([
    prisma.assessment.findMany({ where: { studentId: { in: ids } }, select: { studentId: true, subject: true, marks: true, maxMarks: true, takenOn: true } }),
    prisma.attendance.findMany({ where: { studentId: { in: ids } }, select: { studentId: true, date: true, status: true } }),
  ]) : [[], []];
  const group = <T extends { studentId: string }>(rows: T[]) => { const m = new Map<string, T[]>(); for (const r of rows) { const l = m.get(r.studentId); if (l) l.push(r); else m.set(r.studentId, [r]); } return m; };
  const byA = group(assessments), byT = group(attendance);
  return students.map((s) => {
    const subs = summariseSubjects(byA.get(s.id) ?? []);
    const avg = subs.length ? Math.round((subs.reduce((a, x) => a + x.average, 0) / subs.length) * 10) / 10 : null;
    const att = attendanceSummary(byT.get(s.id) ?? []);
    return { studentId: s.id, userId: s.user.id, name: s.user.name, email: s.user.email, section: s.section, stream: s.stream, average: avg, attendance: att.percent, attendanceDip: att.recentDip, signal: supportSignal(avg, att.percent, att.recentDip) };
  });
}

teachersRouter.get("/me/students", wrap(async (req, res) => {
  const teacherId = await teacherProfileId(req.user!.id);
  const links = await prisma.teacherStudentAssignment.findMany({ where: { teacherId }, include: { student: { include: { user: { select: { id: true, name: true, email: true } } } } } });
  const students = await rosterRows(links.map((l) => l.student));
  ok(res, { students });
}));

teachersRouter.get("/overview", wrap(async (req, res) => {
  const teacherId = await teacherProfileId(req.user!.id);
  const links = await prisma.teacherStudentAssignment.findMany({ where: { teacherId }, include: { student: { include: { user: { select: { id: true, name: true, email: true } } } } } });
  const students = await rosterRows(links.map((l) => l.student));
  const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };
  ok(res, {
    totals: { students: students.length, averageAttendance: avg(students.map((s) => s.attendance)), classAverage: avg(students.map((s) => s.average)), needSupport: students.filter((s) => s.signal === "Needs a check-in" || s.signal === "Worth reviewing").length },
    students,
  });
}));

teachersRouter.get("/students/:id", wrap(async (req, res) => {
  await assertAssigned(req.user!.id, req.params.id);
  const s = await prisma.studentProfile.findUniqueOrThrow({ where: { id: req.params.id }, include: { user: { select: { id: true, name: true, email: true } } } });
  const [assessments, attendance, feedback] = await Promise.all([
    prisma.assessment.findMany({ where: { studentId: s.id }, orderBy: { takenOn: "desc" } }),
    prisma.attendance.findMany({ where: { studentId: s.id }, orderBy: { date: "asc" } }),
    prisma.teacherFeedback.findMany({ where: { studentId: s.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  ok(res, { student: { id: s.id, name: s.user.name, email: s.user.email, stage: s.stage, stream: s.stream, section: s.section }, subjects: summariseSubjects(assessments), assessments, attendance: { ...attendanceSummary(attendance), days: attendance }, feedback });
}));

teachersRouter.post("/students/:id/assessments", wrap(async (req, res) => {
  const teacherId = await assertAssigned(req.user!.id, req.params.id);
  const data = body(req, assessmentSchema);
  const a = await prisma.assessment.create({ data: { ...data, studentId: req.params.id, teacherId } });
  ok(res, a, 201);
}));

teachersRouter.put("/students/:id/assessments/:assessmentId", wrap(async (req, res) => {
  await assertAssigned(req.user!.id, req.params.id);
  const data = body(req, assessmentUpdateSchema);
  const existing = await prisma.assessment.findFirst({ where: { id: req.params.assessmentId, studentId: req.params.id } });
  if (!existing) throw notFound("Assessment not found");
  const marks = data.marks ?? existing.marks, max = data.maxMarks ?? existing.maxMarks;
  if (marks > max) throw new AppError(400, "VALIDATION_ERROR", "Marks cannot exceed maximum marks");
  ok(res, await prisma.assessment.update({ where: { id: existing.id }, data }));
}));

teachersRouter.delete("/students/:id/assessments/:assessmentId", wrap(async (req, res) => {
  await assertAssigned(req.user!.id, req.params.id);
  const r = await prisma.assessment.deleteMany({ where: { id: req.params.assessmentId, studentId: req.params.id } });
  if (!r.count) throw notFound("Assessment not found");
  ok(res, { deleted: true });
}));

teachersRouter.post("/students/:id/attendance", wrap(async (req, res) => {
  await assertAssigned(req.user!.id, req.params.id);
  const { entries } = body(req, attendanceSchema);
  await prisma.$transaction(entries.map((e) => {
    const date = new Date(Date.UTC(e.date.getUTCFullYear(), e.date.getUTCMonth(), e.date.getUTCDate()));
    return prisma.attendance.upsert({ where: { studentId_date: { studentId: req.params.id, date } }, update: { status: e.status }, create: { studentId: req.params.id, date, status: e.status } });
  }));
  ok(res, { saved: entries.length });
}));

teachersRouter.post("/students/:id/feedback", wrap(async (req, res) => {
  const teacherId = await assertAssigned(req.user!.id, req.params.id);
  const data = body(req, teacherFeedbackSchema);
  ok(res, await prisma.teacherFeedback.create({ data: { ...data, studentId: req.params.id, teacherId } }), 201);
}));

teachersRouter.get("/students/:id/progress", wrap(async (req, res) => {
  await assertAssigned(req.user!.id, req.params.id);
  const assessments = await prisma.assessment.findMany({ where: { studentId: req.params.id }, orderBy: { takenOn: "asc" } });
  const trend = assessments.map((a) => ({ subject: a.subject, title: a.title, percent: pct(a.marks, a.maxMarks), date: a.takenOn }));
  let prediction: unknown = { status: "unavailable", reason: "AI service unavailable" };
  try { prediction = await ai.performancePredict(await performancePayload(req.params.id)); } catch (e) { if (!(e instanceof AppError && e.code === "AI_UNAVAILABLE")) throw e; }
  ok(res, { trend, subjects: summariseSubjects(assessments), prediction });
}));

// Bulk marks import. The browser parses the CSV; the server validates every row against the teacher's roster.
teachersRouter.post("/assessments/import", wrap(async (req, res) => {
  const teacherId = await teacherProfileId(req.user!.id);
  const { rows, dryRun } = body(req, importRowsSchema);
  const roster = await prisma.teacherStudentAssignment.findMany({ where: { teacherId }, include: { student: { include: { user: { select: { email: true } } } } } });
  const byEmail = new Map(roster.map((r) => [r.student.user.email, r.student.id]));
  const errors: { row: number; message: string }[] = [];
  const valid: { studentId: string; subject: string; title: string; type: import("../generated/prisma/client.js").AssessmentType; marks: number; maxMarks: number; takenOn: Date }[] = [];
  rows.forEach((r, i) => {
    const studentId = byEmail.get(r.studentEmail);
    const takenOn = new Date(r.takenOn);
    if (!studentId) return void errors.push({ row: i + 1, message: `Student ${r.studentEmail} is not assigned to you` });
    if (Number.isNaN(takenOn.getTime())) return void errors.push({ row: i + 1, message: `Invalid date “${r.takenOn}”` });
    if (r.marks < 0 || r.marks > r.maxMarks) return void errors.push({ row: i + 1, message: `Marks ${r.marks} must be between 0 and ${r.maxMarks}` });
    valid.push({ studentId, subject: r.subject, title: r.title, type: r.type, marks: r.marks, maxMarks: r.maxMarks, takenOn });
  });
  if (!dryRun) {
    if (errors.length) throw new AppError(400, "IMPORT_HAS_ERRORS", "Fix the highlighted rows before importing", errors);
    await prisma.assessment.createMany({ data: valid.map((v) => ({ ...v, teacherId })) });
  }
  ok(res, { dryRun, validRows: valid.length, errors, imported: dryRun ? 0 : valid.length });
}));
