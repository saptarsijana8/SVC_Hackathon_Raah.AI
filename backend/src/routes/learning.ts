import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate, requireRole, requireVerifiedStudent } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/security.js";
import { aiQuota } from "../middleware/quota.js";
import { body } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { notFound, ok, wrap } from "../utils/errors.js";
import { learningAdjustSchema, learningGenerateSchema, learningProgressSchema } from "../validators/index.js";
import type { LearningModule, LearningPath } from "../generated/prisma/client.js";

export const learningRouter = Router();
learningRouter.use(authenticate, requireRole("STUDENT"), requireVerifiedStudent);

const dto = (p: LearningPath & { modules: LearningModule[] }) => {
  const done = p.modules.filter((m) => m.completed).length;
  const remainingHours = p.modules.filter((m) => !m.completed).reduce((s, m) => s + m.estimatedHours, 0);
  return {
    id: p.id, title: p.title, careerGoal: p.careerGoal, summary: p.summary, weeklyHours: p.weeklyHours, targetDate: p.targetDate, status: p.status, createdAt: p.createdAt,
    progress: { completed: done, total: p.modules.length, percent: p.modules.length ? Math.round((done / p.modules.length) * 100) : 0, remainingHours, estimatedWeeksLeft: Math.ceil(remainingHours / Math.max(1, p.weeklyHours)) },
    modules: [...p.modules].sort((a, b) => a.position - b.position),
  };
};

learningRouter.get("/goals", wrap(async (_req, res) => ok(res, await ai.learningGoals())));

learningRouter.post("/generate", aiLimiter, aiQuota, wrap(async (req, res) => {
  const d = body(req, learningGenerateSchema);
  const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: req.user!.id } });
  const known = d.currentSkills ?? (profile.consentCrossModule ? profile.skills : []);
  const plan = await ai.learningGenerate({ career_goal: d.careerGoal, current_skills: known, weekly_hours: d.weeklyHours, experience_level: profile.experienceLevel });
  interface GeneratedModule { title: string; level: string; estimated_hours: number; prerequisite?: string | null; objectives: string[]; exercises: string[]; project?: string | null; resources: import("../generated/prisma/client.js").Prisma.InputJsonValue }
  const modules = plan.modules as GeneratedModule[];
  const totalHours = modules.reduce((s, m) => s + m.estimated_hours, 0);
  const targetDate = d.targetDate ?? new Date(Date.now() + Math.ceil(totalHours / d.weeklyHours) * 7 * 86_400_000);
  const path = await prisma.learningPath.create({
    data: {
      userId: req.user!.id, title: plan.title, careerGoal: plan.career_goal, summary: plan.summary, weeklyHours: d.weeklyHours, targetDate,
      modules: { create: modules.map((m, i) => ({ position: i + 1, title: m.title, level: m.level, estimatedHours: m.estimated_hours, prerequisite: m.prerequisite ?? null, objectives: m.objectives, exercises: m.exercises, project: m.project ?? null, resources: m.resources })) },
    },
    include: { modules: true },
  });
  ok(res, { ...dto(path), skillsAlreadyCovered: plan.skills_already_covered, notes: plan.notes }, 201);
}));

learningRouter.get("/", wrap(async (req, res) => {
  const rows = await prisma.learningPath.findMany({ where: { userId: req.user!.id, status: "ACTIVE" }, orderBy: { createdAt: "desc" }, include: { modules: true } });
  ok(res, rows.map(dto));
}));

const owned = async (userId: string, id: string) => {
  const p = await prisma.learningPath.findFirst({ where: { id, userId }, include: { modules: true } });
  if (!p) throw notFound("Learning path not found");
  return p;
};

learningRouter.get("/:id", wrap(async (req, res) => ok(res, dto(await owned(req.user!.id, req.params.id)))));

learningRouter.patch("/:id/progress", wrap(async (req, res) => {
  const { moduleId, completed } = body(req, learningProgressSchema);
  const p = await owned(req.user!.id, req.params.id);
  if (!p.modules.some((m) => m.id === moduleId)) throw notFound("Step not found in this path");
  await prisma.learningModule.update({ where: { id: moduleId }, data: { completed, completedAt: completed ? new Date() : null } });
  ok(res, dto(await owned(req.user!.id, req.params.id)));
}));

learningRouter.patch("/:id", wrap(async (req, res) => {
  const d = body(req, learningAdjustSchema);
  const p = await owned(req.user!.id, req.params.id);
  const weeklyHours = d.weeklyHours ?? p.weeklyHours;
  const remaining = p.modules.filter((m) => !m.completed).reduce((s, m) => s + m.estimatedHours, 0);
  // If the pace changes and no explicit date is given, recompute the target date from the remaining work.
  const targetDate = d.targetDate === undefined ? (d.weeklyHours ? new Date(Date.now() + Math.ceil(remaining / weeklyHours) * 7 * 86_400_000) : p.targetDate) : d.targetDate;
  await prisma.learningPath.update({ where: { id: p.id }, data: { weeklyHours, targetDate } });
  ok(res, dto(await owned(req.user!.id, p.id)));
}));

learningRouter.delete("/:id", wrap(async (req, res) => {
  const p = await owned(req.user!.id, req.params.id);
  await prisma.learningPath.update({ where: { id: p.id }, data: { status: "ARCHIVED" } });
  ok(res, { archived: true });
}));
