import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate, requireRole, requireVerifiedStudent } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/security.js";
import { aiQuota } from "../middleware/quota.js";
import { body } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { AppError, notFound, ok, wrap } from "../utils/errors.js";
import { interviewAnswerSchema, interviewStartSchema } from "../validators/index.js";
import type { InterviewQuestion } from "../generated/prisma/client.js";

export const interviewsRouter = Router();
interviewsRouter.use(authenticate, requireRole("STUDENT"), requireVerifiedStudent);

const publicQ = (q: InterviewQuestion) => ({ id: q.id, position: q.position, text: q.text, focus: q.focus });

async function ownedSession(userId: string, id: string) {
  const s = await prisma.interviewSession.findFirst({ where: { id, userId }, include: { questions: { orderBy: { position: "asc" } } } });
  if (!s) throw notFound("Interview session not found");
  return s;
}

interface GeneratedQuestion { text: string; focus?: string | null; key_concepts?: string[] }
interface EvaluationResult { score?: number; criteria?: { name: string; score: number }[]; [k: string]: unknown }
interface InterviewSummary { focusNext?: string | null }

interviewsRouter.post("/start", aiLimiter, aiQuota, wrap(async (req, res) => {
  const d = body(req, interviewStartSchema);
  const gen = await ai.interviewQuestions({ kind: d.kind, target_role: d.targetRole, difficulty: d.difficulty, count: d.questionCount });
  const session = await prisma.interviewSession.create({
    data: { userId: req.user!.id, kind: d.kind, targetRole: d.targetRole, difficulty: d.difficulty,
      questions: { create: (gen.questions as GeneratedQuestion[]).map((q, i) => ({ position: i + 1, text: q.text, focus: q.focus ?? null, keyConcepts: q.key_concepts ?? [] })) } },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  // Questions are revealed one at a time; key concepts (the evaluation basis) are never sent to the browser.
  ok(res, { id: session.id, kind: session.kind, targetRole: session.targetRole, difficulty: session.difficulty, total: session.questions.length, questionSource: gen.source, currentQuestion: publicQ(session.questions[0]) }, 201);
}));

interviewsRouter.post("/:id/answer", aiLimiter, aiQuota, wrap(async (req, res) => {
  const d = body(req, interviewAnswerSchema);
  const session = await ownedSession(req.user!.id, req.params.id);
  if (session.status === "COMPLETED") throw new AppError(409, "SESSION_COMPLETED", "This session is already completed");
  const q = session.questions.find((x) => x.id === d.questionId);
  if (!q) throw notFound("Question not found in this session");
  if (q.answeredAt || q.skipped) throw new AppError(409, "ALREADY_ANSWERED", "This question has already been answered");
  let evaluation: EvaluationResult | null = null;
  if (d.skip) {
    await prisma.interviewQuestion.update({ where: { id: q.id }, data: { skipped: true, answeredAt: new Date() } });
  } else {
    const ev = await ai.interviewEvaluate({ kind: session.kind, target_role: session.targetRole, difficulty: session.difficulty, question: q.text, focus: q.focus, key_concepts: q.keyConcepts ?? [], answer: d.answer });
    evaluation = ev;
    await prisma.interviewQuestion.update({ where: { id: q.id }, data: { answer: d.answer, evaluation: ev as import("../generated/prisma/client.js").Prisma.InputJsonValue, score: ev.score, answeredAt: new Date() } });
  }
  const next = session.questions.find((x) => x.position > q.position);
  ok(res, { evaluation, nextQuestion: next ? publicQ(next) : null, progress: { answered: q.position, total: session.questions.length } });
}));

interviewsRouter.post("/:id/complete", wrap(async (req, res) => {
  const session = await ownedSession(req.user!.id, req.params.id);
  if (session.status === "COMPLETED") return ok(res, { id: session.id, overallScore: session.overallScore, summary: session.summary });
  const answered = session.questions.filter((q) => q.score !== null && q.evaluation);
  if (!answered.length) throw new AppError(400, "NO_ANSWERS", "Answer at least one question before finishing the session");
  const overall = Math.round(answered.reduce((s, q) => s + (q.score ?? 0), 0) / answered.length);
  // Average each rubric criterion across answered questions (same criteria the AI service used).
  const sums = new Map<string, number[]>();
  for (const q of answered) for (const c of ((q.evaluation as EvaluationResult | null)?.criteria ?? [])) sums.set(c.name, [...(sums.get(c.name) ?? []), c.score]);
  const criteria = [...sums.entries()].map(([name, v]) => ({ name, score: Math.round(v.reduce((a, b) => a + b, 0) / v.length) }));
  const weakest = [...criteria].sort((a, b) => a.score - b.score)[0];
  const strongest = [...criteria].sort((a, b) => b.score - a.score)[0];
  // Compare with the previous completed session for the same student to show improvement honestly.
  const prev = await prisma.interviewSession.findFirst({ where: { userId: req.user!.id, status: "COMPLETED", id: { not: session.id } }, orderBy: { startedAt: "desc" } });
  const completedAt = new Date();
  const summary = {
    answered: answered.length, skipped: session.questions.filter((q) => q.skipped).length, total: session.questions.length,
    minutesPracticed: Math.max(1, Math.round((completedAt.getTime() - session.startedAt.getTime()) / 60_000)),
    criteria, strongest: strongest?.name ?? null, focusNext: weakest?.name ?? null,
    changeSinceLast: prev?.overallScore != null ? overall - prev.overallScore : null,
    note: "Scores come from a transparent rubric applied to each answer; they are practice feedback, not a prediction of interview outcomes.",
  };
  await prisma.interviewSession.update({ where: { id: session.id }, data: { status: "COMPLETED", completedAt, overallScore: overall, summary } });
  ok(res, { id: session.id, overallScore: overall, summary });
}));

interviewsRouter.get("/history", wrap(async (req, res) => {
  const rows = await prisma.interviewSession.findMany({ where: { userId: req.user!.id }, orderBy: { startedAt: "desc" }, take: 50, include: { _count: { select: { questions: true } } } });
  const scores = rows.filter((r) => r.overallScore !== null).reverse().map((r) => ({ date: r.startedAt, score: r.overallScore }));
  ok(res, { sessions: rows.map((r) => ({ id: r.id, kind: r.kind, targetRole: r.targetRole, difficulty: r.difficulty, status: r.status, overallScore: r.overallScore, focusNext: (r.summary as InterviewSummary | null)?.focusNext ?? null, questions: r._count.questions, startedAt: r.startedAt })), trend: scores });
}));

interviewsRouter.get("/:id", wrap(async (req, res) => {
  const s = await ownedSession(req.user!.id, req.params.id);
  const current = s.questions.find((q) => !q.answeredAt && !q.skipped) ?? null;
  ok(res, {
    id: s.id, kind: s.kind, targetRole: s.targetRole, difficulty: s.difficulty, status: s.status, overallScore: s.overallScore, summary: s.summary,
    total: s.questions.length, currentQuestion: s.status === "IN_PROGRESS" && current ? publicQ(current) : null,
    answered: s.questions.filter((q) => q.answeredAt).map((q) => ({ ...publicQ(q), answer: q.answer, skipped: q.skipped, evaluation: q.evaluation })),
  });
}));
