import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate, requireRole, requireVerifiedStudent } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/security.js";
import { aiQuota } from "../middleware/quota.js";
import { body, query } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { notFound, ok, wrap } from "../utils/errors.js";
import { courseTerms } from "../utils/courses.js";
import { admissionRecommendSchema, chatSchema } from "../validators/index.js";
import type { AdmissionReference } from "../generated/prisma/client.js";

export const admissionsRouter = Router();
admissionsRouter.use(authenticate, requireRole("STUDENT"), requireVerifiedStudent);

const refDto = (r: AdmissionReference) => ({
  id: r.id, collegeName: r.collegeName, city: r.city, state: r.state, course: r.course, exam: r.exam,
  closingPercentile: r.closingPercentile, closingYear: r.closingYear, annualFeeInr: r.annualFeeInr, minPcmPercent: r.minPcmPercent,
  sourceName: r.sourceName, sourceUrl: r.sourceUrl, retrievedOn: r.retrievedOn, verified: r.verified, notes: r.notes,
});

admissionsRouter.get("/references", wrap(async (req, res) => {
  const q = query(req, z.object({ q: z.string().trim().max(100).optional(), course: z.string().trim().max(100).optional(), exam: z.string().trim().max(60).optional(), state: z.string().trim().max(80).optional() }));
  const rows = await prisma.admissionReference.findMany({
    where: {
      ...(q.course && { course: { contains: q.course, mode: "insensitive" } }),
      ...(q.exam && { exam: { equals: q.exam, mode: "insensitive" } }),
      ...(q.state && { state: { equals: q.state, mode: "insensitive" } }),
      ...(q.q && { OR: [{ collegeName: { contains: q.q, mode: "insensitive" } }, { city: { contains: q.q, mode: "insensitive" } }] }),
    },
    orderBy: { collegeName: "asc" }, take: 200,
  });
  ok(res, rows.map(refDto));
}));

admissionsRouter.post("/recommend", aiLimiter, aiQuota, wrap(async (req, res) => {
  const input = body(req, admissionRecommendSchema);
  const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: req.user!.id } });
  const course = input.course ?? profile.preferredCourse ?? undefined;
  const exam = input.exam ?? profile.examName ?? undefined;
  const score = input.score ?? profile.examScore ?? undefined;
  const state = input.state ?? profile.state ?? undefined;
  const refs = await prisma.admissionReference.findMany({ where: course ? { OR: courseTerms(course).map((t) => ({ course: { contains: t, mode: "insensitive" as const } })) } : {}, take: 300 });
  const result = await ai.admissionRecommend({
    profile: { course, exam, score, state, budget_max_inr: input.budgetMaxInr ?? profile.budgetMaxInr ?? undefined, pcm_percent: input.pcmPercent, category: input.category ?? profile.category ?? undefined },
    references: refs.map((r) => ({ id: r.id, college_name: r.collegeName, city: r.city, state: r.state, course: r.course, exam: r.exam, closing_percentile: r.closingPercentile, closing_year: r.closingYear, annual_fee_inr: r.annualFeeInr, min_pcm_percent: r.minPcmPercent, source_name: r.sourceName, source_url: r.sourceUrl, retrieved_on: r.retrievedOn?.toISOString().slice(0, 10) ?? null, verified: r.verified })),
  });
  const saved = new Set((await prisma.shortlistedCollege.findMany({ where: { userId: req.user!.id }, select: { referenceId: true } })).map((s) => s.referenceId));
  ok(res, { ...result, matches: result.matches.map((m: { reference_id: string; [k: string]: unknown }) => ({ ...m, shortlisted: saved.has(m.reference_id) })) });
}));

admissionsRouter.get("/shortlist", wrap(async (req, res) => {
  const rows = await prisma.shortlistedCollege.findMany({ where: { userId: req.user!.id }, include: { reference: true }, orderBy: { createdAt: "desc" } });
  ok(res, rows.map((r) => refDto(r.reference)));
}));

admissionsRouter.post("/shortlist/:referenceId", wrap(async (req, res) => {
  const ref = await prisma.admissionReference.findUnique({ where: { id: req.params.referenceId } });
  if (!ref) throw notFound("College not found");
  const key = { userId_referenceId: { userId: req.user!.id, referenceId: ref.id } };
  const existing = await prisma.shortlistedCollege.findUnique({ where: key });
  if (existing) await prisma.shortlistedCollege.delete({ where: key });
  else await prisma.shortlistedCollege.create({ data: { userId: req.user!.id, referenceId: ref.id } });
  ok(res, { shortlisted: !existing });
}));

const STOP = new Set(["the", "and", "for", "with", "what", "which", "are", "how", "can", "show", "colleges", "college", "under", "from", "that", "this", "need", "about", "tell", "compare", "documents", "lakh"]);

admissionsRouter.post("/chat", aiLimiter, aiQuota, wrap(async (req, res) => {
  const { conversationId, message } = body(req, chatSchema);
  const uid = req.user!.id;
  let convo = conversationId ? await prisma.chatConversation.findFirst({ where: { id: conversationId, userId: uid } }) : null;
  if (conversationId && !convo) throw notFound("Conversation not found");
  if (!convo) convo = await prisma.chatConversation.create({ data: { userId: uid, title: message.slice(0, 60) } });

  const history = await prisma.chatMessage.findMany({ where: { conversationId: convo.id }, orderBy: { createdAt: "desc" }, take: 10 });
  history.reverse();
  const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: uid } });

  // Retrieval: keyword match over the maintained reference dataset. The model may only use what is retrieved here.
  const terms = message.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOP.has(t));
  const or = terms.flatMap((t) => [{ collegeName: { contains: t, mode: "insensitive" as const } }, { city: { contains: t, mode: "insensitive" as const } }, { state: { contains: t, mode: "insensitive" as const } }, { course: { contains: t, mode: "insensitive" as const } }, { exam: { contains: t, mode: "insensitive" as const } }]);
  let refs = or.length ? await prisma.admissionReference.findMany({ where: { OR: or }, take: 8 }) : [];
  if (!refs.length && profile.state) refs = await prisma.admissionReference.findMany({ where: { state: profile.state }, take: 6 });

  const result = await ai.admissionChat({
    message, history: history.map((m) => ({ role: m.role === "USER" ? "user" : "assistant", content: m.content })),
    profile: { course: profile.preferredCourse, exam: profile.examName, score: profile.examScore, state: profile.state, budget_max_inr: profile.budgetMaxInr },
    references: refs.map((r) => ({ id: r.id, college_name: r.collegeName, city: r.city, state: r.state, course: r.course, exam: r.exam, closing_percentile: r.closingPercentile, closing_year: r.closingYear, annual_fee_inr: r.annualFeeInr, min_pcm_percent: r.minPcmPercent, source_name: r.sourceName, source_url: r.sourceUrl, retrieved_on: r.retrievedOn?.toISOString().slice(0, 10) ?? null, verified: r.verified })),
  });
  await prisma.chatMessage.createMany({ data: [{ conversationId: convo.id, role: "USER", content: message }, { conversationId: convo.id, role: "ASSISTANT", content: result.answer, sources: result.sources }] });
  await prisma.chatConversation.update({ where: { id: convo.id }, data: { updatedAt: new Date() } });
  ok(res, { conversationId: convo.id, answer: result.answer, sources: result.sources, limitations: result.limitations, llmUsed: result.llm_used });
}));

admissionsRouter.get("/conversations", wrap(async (req, res) => {
  ok(res, await prisma.chatConversation.findMany({ where: { userId: req.user!.id }, orderBy: { updatedAt: "desc" }, take: 30, select: { id: true, title: true, updatedAt: true } }));
}));
admissionsRouter.get("/conversations/:id", wrap(async (req, res) => {
  const c = await prisma.chatConversation.findFirst({ where: { id: req.params.id, userId: req.user!.id }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!c) throw notFound("Conversation not found");
  ok(res, c);
}));
admissionsRouter.delete("/conversations/:id", wrap(async (req, res) => {
  const convo = await prisma.chatConversation.findFirst({ where: { id: req.params.id, userId: req.user!.id }, select: { id: true } });
  if (!convo) throw notFound("Conversation not found");
  await prisma.chatConversation.delete({ where: { id: convo.id } });
  ok(res, { deleted: true });
}));
