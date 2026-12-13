import { Router } from "express";
import { prisma } from "../db.js";
import type { Request } from "express";
import { authenticate, requireRole, requireVerifiedStudent } from "../middleware/auth.js";
import { body } from "../middleware/validate.js";
import { storage } from "../services/storage.js";
import { attendanceSummary, summariseSubjects } from "../services/academics.js";
import argon2 from "argon2";
import { assertLoginAllowed, clearLoginFailures, recordLoginFailure } from "../services/loginGuard.js";
import { AppError, notFound, ok, wrap } from "../utils/errors.js";
import { audit } from "../utils/audit.js";
import { deleteAccountSchema, studentProfileSchema } from "../validators/index.js";

export const studentsRouter = Router();
studentsRouter.use(authenticate, requireRole("STUDENT"));
// Everything except taking your data out or deleting your account needs a verified email (M-1).
const ownDataRights = (req: Request) => (req.method === "GET" && req.path === "/me/export") || (req.method === "DELETE" && req.path === "/me");
studentsRouter.use((req, res, next) => (ownDataRights(req) ? next() : requireVerifiedStudent(req, res, next)));

const loadProfile = async (userId: string) => {
  const p = await prisma.studentProfile.findUnique({ where: { userId }, include: { user: { select: { name: true, email: true } } } });
  if (!p) throw notFound("Student profile not found");
  return p;
};

const completeness = (p: Awaited<ReturnType<typeof loadProfile>>) => {
  const checks = [p.stage, p.stream, p.board, p.city, p.state, p.interests.length, p.skills.length, p.goals.length, p.examName, p.preferredCourse, p.experienceLevel];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
};

studentsRouter.get("/me", wrap(async (req, res) => {
  const p = await loadProfile(req.user!.id);
  ok(res, { ...p, completeness: completeness(p) });
}));

studentsRouter.put("/me", wrap(async (req, res) => {
  const { name, ...data } = body(req, studentProfileSchema);
  const [, p] = await prisma.$transaction([
    name ? prisma.user.update({ where: { id: req.user!.id }, data: { name } }) : prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } }),
    prisma.studentProfile.update({ where: { userId: req.user!.id }, data, include: { user: { select: { name: true, email: true } } } }),
  ]);
  ok(res, { ...p, completeness: completeness(p) });
}));

studentsRouter.get("/dashboard", wrap(async (req, res) => {
  const uid = req.user!.id;
  const p = await loadProfile(uid);
  const [resume, path, shortlist, interview, assessments, attendance] = await Promise.all([
    prisma.resumeAnalysis.findFirst({ where: { resume: { userId: uid, deletedAt: null } }, orderBy: { createdAt: "desc" }, select: { overallScore: true, targetRole: true, createdAt: true } }),
    prisma.learningPath.findFirst({ where: { userId: uid, status: "ACTIVE" }, orderBy: { createdAt: "desc" }, include: { modules: { orderBy: { position: "asc" } } } }),
    prisma.shortlistedCollege.findMany({ where: { userId: uid }, include: { reference: true }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.interviewSession.findFirst({ where: { userId: uid, status: "COMPLETED" }, orderBy: { startedAt: "desc" }, select: { id: true, kind: true, overallScore: true, completedAt: true } }),
    prisma.assessment.findMany({ where: { studentId: p.id }, select: { subject: true, marks: true, maxMarks: true, takenOn: true } }),
    prisma.attendance.findMany({ where: { studentId: p.id }, select: { date: true, status: true } }),
  ]);
  const done = path?.modules.filter((m) => m.completed).length ?? 0;
  const next = path?.modules.find((m) => !m.completed) ?? null;

  // Rule-based "next best actions": each is derived from a concrete gap in the student's own data.
  const actions: { key: string; title: string; text: string; target: string }[] = [];
  if (!p.onboardingDone || completeness(p) < 70) actions.push({ key: "profile", title: "Complete your profile", text: "A fuller profile gives sharper college, career and learning suggestions.", target: "profile" });
  if (!p.examName || p.examScore == null) actions.push({ key: "exam", title: "Add your exam details", text: "Add your exam and expected score so admission matches are meaningful.", target: "admission" });
  if (!resume) actions.push({ key: "resume", title: "Analyse your resume", text: "Upload a PDF or DOCX to see what is working and what is missing.", target: "resume" });
  if (!path) actions.push({ key: "learning", title: "Create a learning path", text: "Pick a career goal and get a step-by-step roadmap.", target: "learning" });
  if (!interview) actions.push({ key: "interview", title: "Practise your first interview", text: "A friendly, untimed warm-up round is a good start.", target: "interview" });

  ok(res, {
    greetingName: req.user!.name.split(" ")[0],
    profileCompleteness: completeness(p),
    actions: actions.slice(0, 3),
    learning: path ? { id: path.id, title: path.title, completed: done, total: path.modules.length, percent: path.modules.length ? Math.round((done / path.modules.length) * 100) : 0, next: next && { id: next.id, title: next.title, level: next.level, estimatedHours: next.estimatedHours } } : null,
    latestResume: resume,
    shortlist: shortlist.map((s) => ({ id: s.referenceId, collegeName: s.reference.collegeName, city: s.reference.city, state: s.reference.state, course: s.reference.course })),
    lastInterview: interview,
    academics: { subjects: summariseSubjects(assessments), attendance: attendanceSummary(attendance) },
  });
}));

// Read-only view: students can never write assessments, attendance or teacher feedback.
studentsRouter.get("/academics", wrap(async (req, res) => {
  const p = await loadProfile(req.user!.id);
  const [assessments, attendance, feedback] = await Promise.all([
    prisma.assessment.findMany({ where: { studentId: p.id }, orderBy: { takenOn: "asc" }, select: { id: true, subject: true, title: true, type: true, term: true, marks: true, maxMarks: true, takenOn: true } }),
    prisma.attendance.findMany({ where: { studentId: p.id }, orderBy: { date: "asc" }, select: { date: true, status: true } }),
    prisma.teacherFeedback.findMany({ where: { studentId: p.id, visibleToStudent: true }, orderBy: { createdAt: "desc" }, take: 10, include: { teacher: { include: { user: { select: { name: true } } } } } }),
  ]);
  ok(res, {
    subjects: summariseSubjects(assessments),
    assessments,
    attendance: { ...attendanceSummary(attendance), days: attendance },
    feedback: feedback.map((f) => ({ id: f.id, body: f.body, createdAt: f.createdAt, teacherName: f.teacher.user.name })),
  });
}));

studentsRouter.get("/me/export", wrap(async (req, res) => {
  const uid = req.user!.id;
  const p = await loadProfile(uid);
  const [resumes, careers, paths, interviews, chats, assessments, attendance] = await Promise.all([
    prisma.resume.findMany({ where: { userId: uid, deletedAt: null }, select: { id: true, originalName: true, createdAt: true, analyses: { select: { targetRole: true, overallScore: true, result: true, createdAt: true } } } }),
    prisma.careerRecommendation.findMany({ where: { userId: uid } }),
    prisma.learningPath.findMany({ where: { userId: uid }, include: { modules: true } }),
    prisma.interviewSession.findMany({ where: { userId: uid }, include: { questions: true } }),
    prisma.chatConversation.findMany({ where: { userId: uid }, include: { messages: true } }),
    prisma.assessment.findMany({ where: { studentId: p.id } }),
    prisma.attendance.findMany({ where: { studentId: p.id } }),
  ]);
  await audit(req, uid, "student.export", "user", uid);
  ok(res, { exportedAt: new Date().toISOString(), profile: p, resumes, careers, learningPaths: paths, interviews, admissionChats: chats, assessments, attendance });
}));

studentsRouter.delete("/me", wrap(async (req, res) => {
  const { password } = body(req, deleteAccountSchema);
  const uid = req.user!.id;
  // L-4: a stolen or left-open session must not be enough to erase an account. Re-enter the password; wrong
  // guesses count towards the same per-account lock as sign-in so this route cannot be used to brute-force it.
  await assertLoginAllowed(req.user!.email);
  const account = await prisma.user.findUniqueOrThrow({ where: { id: uid }, select: { passwordHash: true } });
  if (!(await argon2.verify(account.passwordHash, password).catch(() => false))) {
    await recordLoginFailure(req.user!.email);
    throw new AppError(403, "PASSWORD_INCORRECT", "That password is incorrect.");
  }
  await clearLoginFailures(req.user!.email);
  const files = await prisma.resume.findMany({ where: { userId: uid }, select: { storedName: true } });
  await Promise.all(files.map((f) => storage.remove(f.storedName)));
  await audit(req, null, "student.delete_account", "user", uid);
  await prisma.user.delete({ where: { id: uid } }); // cascades to all of the student's data
  res.clearCookie("raah_access"); res.clearCookie("raah_refresh", { path: "/api/v1/auth" }); res.clearCookie("raah_csrf");
  ok(res, { deleted: true });
}));
