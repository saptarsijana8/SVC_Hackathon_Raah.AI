import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate, requireRole, requireVerifiedStudent } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/security.js";
import { aiQuota } from "../middleware/quota.js";
import { body } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { answersToProfile, careerAssessment } from "../data/careerAssessment.js";
import { ok, wrap } from "../utils/errors.js";
import { careerPrefSchema, careerRecommendSchema } from "../validators/index.js";

export const careersRouter = Router();
careersRouter.use(authenticate, requireRole("STUDENT"), requireVerifiedStudent);

careersRouter.get("/assessment", (_req, res) => ok(res, careerAssessment));

careersRouter.get("/preferences", wrap(async (req, res) => {
  ok(res, (await prisma.careerPreference.findUnique({ where: { userId: req.user!.id } })) ?? { interests: [], workStyle: null, domains: [] });
}));

careersRouter.put("/preferences", wrap(async (req, res) => {
  const d = body(req, careerPrefSchema);
  ok(res, await prisma.careerPreference.upsert({ where: { userId: req.user!.id }, update: d, create: { userId: req.user!.id, ...d } }));
}));

careersRouter.post("/recommend", aiLimiter, aiQuota, wrap(async (req, res) => {
  const { answers } = body(req, careerRecommendSchema);
  const uid = req.user!.id;
  const [profile, pref] = await Promise.all([prisma.studentProfile.findUniqueOrThrow({ where: { userId: uid } }), prisma.careerPreference.findUnique({ where: { userId: uid } })]);
  const fromAnswers = answers ? answersToProfile(answers) : { interests: [] as string[], workStyle: undefined };
  const interests = [...new Set([...fromAnswers.interests, ...(pref?.interests ?? []), ...profile.interests])];
  const workStyle = fromAnswers.workStyle ?? pref?.workStyle ?? undefined;
  if (answers) await prisma.careerPreference.upsert({ where: { userId: uid }, update: { interests, workStyle, answers }, create: { userId: uid, interests, workStyle, answers } });
  // Cross-module data (marks, skills) is only used when the student consented to it.
  const result = await ai.careerRecommend({
    stage: profile.stage, stream: profile.stream, interests, skills: profile.consentCrossModule ? profile.skills : [], goals: profile.goals, domains: pref?.domains ?? [], work_style: workStyle, experience_level: profile.experienceLevel,
  });
  const row = await prisma.careerRecommendation.create({ data: { userId: uid, items: result.recommendations, llmUsed: Boolean(result.llm?.used) } });
  ok(res, { id: row.id, createdAt: row.createdAt, ...result }, 201);
}));

careersRouter.get("/recommendations", wrap(async (req, res) => {
  const rows = await prisma.careerRecommendation.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, take: 5 });
  ok(res, { latest: rows[0] ? { id: rows[0].id, createdAt: rows[0].createdAt, recommendations: rows[0].items, llmUsed: rows[0].llmUsed } : null, history: rows.map((r) => ({ id: r.id, createdAt: r.createdAt })) });
}));
