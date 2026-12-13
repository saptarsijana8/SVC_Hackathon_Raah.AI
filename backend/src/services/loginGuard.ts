import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { sha256 } from "../utils/crypto.js";

/**
 * Per-account failed-login counting (H-3). Counts are stored in PostgreSQL so they hold across
 * replicas and restarts, and they are keyed by a hash of the email address whether or not the
 * account exists, so a locked response does not reveal which addresses are registered.
 * Parallel guesses can overshoot the limit by the number of in-flight requests; the per-IP limiter bounds that.
 */
const keyFor = (email: string) => sha256(`login:${email.trim().toLowerCase()}`);
const windowStart = () => new Date(Date.now() - env.LOGIN_FAILURE_WINDOW_MIN * 60_000);

export async function assertLoginAllowed(email: string) {
  const failures = await prisma.loginFailure.count({ where: { emailKey: keyFor(email), createdAt: { gt: windowStart() } } });
  if (failures >= env.LOGIN_MAX_FAILURES) {
    throw new AppError(429, "LOGIN_LOCKED", `Too many failed sign-in attempts. Try again in about ${env.LOGIN_FAILURE_WINDOW_MIN} minutes, or reset your password.`);
  }
}

export async function recordLoginFailure(email: string) {
  await prisma.loginFailure.create({ data: { emailKey: keyFor(email) } });
  // Keep the table small: anything older than a day can never affect a decision.
  await prisma.loginFailure.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });
}

export async function clearLoginFailures(email: string) {
  await prisma.loginFailure.deleteMany({ where: { emailKey: keyFor(email) } });
}
