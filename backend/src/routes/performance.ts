import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate, requireRole, requireVerifiedStudent } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/security.js";
import { aiQuota } from "../middleware/quota.js";
import { ai } from "../services/aiClient.js";
import { attendanceSummary, performancePayload, summariseSubjects } from "../services/academics.js";
import { AppError, ok, wrap } from "../utils/errors.js";

export const performanceRouter = Router();
performanceRouter.use(authenticate, requireRole("STUDENT"), requireVerifiedStudent);

const studentId = async (userId: string) => (await prisma.studentProfile.findUniqueOrThrow({ where: { userId } })).id;

performanceRouter.get("/overview", wrap(async (req, res) => {
  const sid = await studentId(req.user!.id);
  const [assessments, attendance] = await Promise.all([prisma.assessment.findMany({ where: { studentId: sid }, orderBy: { takenOn: "asc" } }), prisma.attendance.findMany({ where: { studentId: sid } })]);
  let prediction: unknown;
  try { prediction = await ai.performancePredict(await performancePayload(sid)); }
  catch (e) { if (e instanceof AppError && e.code === "AI_UNAVAILABLE") prediction = { status: "unavailable", message: e.message }; else throw e; }
  ok(res, { subjects: summariseSubjects(assessments), attendance: attendanceSummary(attendance), prediction });
}));

performanceRouter.post("/predict", aiLimiter, aiQuota, wrap(async (req, res) => {
  ok(res, await ai.performancePredict(await performancePayload(await studentId(req.user!.id))));
}));

performanceRouter.get("/recommendations", aiLimiter, aiQuota, wrap(async (req, res) => {
  const p = await ai.performancePredict(await performancePayload(await studentId(req.user!.id)));
  ok(res, { status: p.status, recommendations: p.recommendations ?? [], message: p.message ?? null });
}));
