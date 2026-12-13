import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);

/**
 * M-2: per-user daily cap on LLM-backed requests, independent of IP (shared NATs and spoofed headers
 * cannot raise or lower it). The increment is a single atomic upsert guarded by `count < limit`, so
 * parallel requests cannot overshoot. A request that later fails still counts: the cap bounds provider cost.
 */
export async function aiQuota(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const limit = env.AI_DAILY_QUOTA;
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "AiUsage" ("userId", "day", "count") VALUES (${userId}, ${utcDay()}, 1)
      ON CONFLICT ("userId", "day") DO UPDATE SET "count" = "AiUsage"."count" + 1
      WHERE "AiUsage"."count" < ${limit}
      RETURNING "count"`;
    if (rows.length === 0) {
      const tomorrow = new Date(); tomorrow.setUTCHours(24, 0, 0, 0);
      res.setHeader("Retry-After", String(Math.ceil((tomorrow.getTime() - Date.now()) / 1000)));
      throw new AppError(429, "AI_QUOTA_EXCEEDED", `You have used today's ${limit} AI requests. The allowance resets at midnight UTC.`, { limit, resetsAt: tomorrow.toISOString() });
    }
    res.setHeader("X-AI-Quota-Remaining", String(limit - rows[0]!.count));
    next();
  } catch (e) { next(e); }
}
