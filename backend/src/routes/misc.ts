import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/auth.js";
import { body } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { AppError, ok, wrap } from "../utils/errors.js";
import { feedbackSchema } from "../validators/index.js";

export const miscRouter = Router();

miscRouter.get("/health", wrap(async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  ok(res, { status: "ok", time: new Date().toISOString() });
}));

// Lets the UI show its "AI saathi is taking a break" state without trying a real AI action first.
miscRouter.get("/ai/status", authenticate, wrap(async (_req, res) => {
  try { const h = await ai.health(); ok(res, { available: true, llmConfigured: h.llm.configured }); }
  catch (e) { if (e instanceof AppError) return ok(res, { available: false, llmConfigured: false }); throw e; }
}));

miscRouter.post("/feedback", authenticate, wrap(async (req, res) => {
  const d = body(req, feedbackSchema);
  await prisma.aiFeedback.create({ data: { userId: req.user!.id, ...d } });
  ok(res, { recorded: true }, 201);
}));
