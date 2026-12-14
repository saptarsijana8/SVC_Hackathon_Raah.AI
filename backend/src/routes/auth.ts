import { Router } from "express";
import argon2 from "argon2";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { authenticate } from "../middleware/auth.js";
import { authLimiter, loginLimiter } from "../middleware/security.js";
import { body } from "../middleware/validate.js";
import { REFRESH_COOKIE, clearSessionCookies, issueRefresh, setSessionCookies, signAccess } from "../services/tokens.js";
import { sendMail } from "../services/mailer.js";
import { assertLoginAllowed, clearLoginFailures, recordLoginFailure } from "../services/loginGuard.js";
import { AppError, conflict, ok, unauthorized, wrap } from "../utils/errors.js";
import { randomToken, sha256, sixDigitCode } from "../utils/crypto.js";
import { audit } from "../utils/audit.js";
import { log } from "../utils/logger.js";
import type { Role } from "../generated/prisma/client.js";
import { forgotSchema, loginSchema, registerSchema, resetSchema, verifyEmailSchema } from "../validators/index.js";

export const authRouter = Router();
// Rate limits are applied per route: the strict limiters guard credential routes only, so session
// housekeeping (/me, /refresh, /logout) uses just the general limiter and a shared school IP is not locked out.

const publicUser = (u: { id: string; email: string; name: string; role: string; emailVerifiedAt: Date | null }) => ({
  id: u.id, email: u.email, name: u.name, role: u.role, emailVerified: Boolean(u.emailVerifiedAt),
});
const ARGON = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
// A pre-computed hash so that login timing doesn't reveal whether an email exists.
const DUMMY_HASH = await argon2.hash("not-a-real-password", ARGON);

async function startSession(res: import("express").Response, user: { id: string; role: Role }, familyId?: string) {
  const refresh = await issueRefresh(user.id, familyId);
  // M-4: the access token travels only in an HttpOnly cookie; it is never returned in a JSON body.
  setSessionCookies(res, signAccess(user.id, user.role), refresh);
}

async function createVerification(userId: string, email: string) {
  const code = sixDigitCode();
  await prisma.oneTimeToken.updateMany({ where: { userId, type: "EMAIL_VERIFY", usedAt: null }, data: { usedAt: new Date() } });
  await prisma.oneTimeToken.create({ data: { userId, type: "EMAIL_VERIFY", tokenHash: sha256(code), expiresAt: new Date(Date.now() + 15 * 60_000) } });
  // M-10: send after the DB write without failing the request; a resend endpoint exists if delivery fails.
  void sendMail(email, "Your Raah.AI verification code", `Your code is ${code}. It expires in 15 minutes.`).catch((e) => log.error("verification mail failed", { userId, error: String(e) }));
  return code;
}

authRouter.post("/register", authLimiter, wrap(async (req, res) => {
  const data = body(req, registerSchema);
  if (await prisma.user.findUnique({ where: { email: data.email } })) throw conflict("An account with this email already exists");
  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash: await argon2.hash(data.password, ARGON),
      role: "STUDENT",
      ...(env.EMAIL_VERIFICATION_REQUIRED ? {} : { emailVerifiedAt: new Date() }),
      studentProfile: { create: {} },
    },
  });
  const code = env.EMAIL_VERIFICATION_REQUIRED ? await createVerification(user.id, user.email) : undefined;
  await startSession(res, user);
  ok(res, { user: publicUser(user), ...(env.EXPOSE_DEV_TOKENS && code ? { devVerificationCode: code } : {}) }, 201);
}));

authRouter.post("/login", loginLimiter, wrap(async (req, res) => {
  const { email, password } = body(req, loginSchema);
  await assertLoginAllowed(email);
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await argon2.verify(user?.passwordHash ?? DUMMY_HASH, password).catch(() => false);
  if (!user || !valid || user.deletedAt) {
    await recordLoginFailure(email);
    throw unauthorized("Incorrect email or password");
  }
  await clearLoginFailures(email);
  if (user.status !== "ACTIVE") throw new AppError(403, "ACCOUNT_DISABLED", "This account has been paused. Please contact your administrator.");
  await startSession(res, user);
  ok(res, { user: publicUser(user) });
}));

/** Refresh token from the HttpOnly cookie; a body token is accepted only on the test/API-client path. */
const refreshTokenFrom = (req: import("express").Request) =>
  (req.cookies?.[REFRESH_COOKIE] as string | undefined) ?? (env.ALLOW_BEARER_AUTH && typeof req.body?.refreshToken === "string" ? (req.body.refreshToken as string) : undefined);

authRouter.post("/refresh", wrap(async (req, res) => {
  const token = refreshTokenFrom(req);
  if (!token) throw unauthorized("No refresh token");
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!row) throw unauthorized("Invalid refresh token");
  if (row.revokedAt) {
    // Rotated moments ago: almost certainly a second tab that read the cookie before the first tab's response landed.
    if (Date.now() - row.revokedAt.getTime() <= env.REFRESH_RACE_GRACE_MS) throw new AppError(401, "REFRESH_RACE", "Your session was just refreshed in another tab. Retry the request.");
    // A rotated token was presented again: assume theft and revoke the whole family.
    await prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
    clearSessionCookies(res);
    throw unauthorized("Session no longer valid. Please log in again.");
  }
  if (row.expiresAt < new Date() || row.user.status !== "ACTIVE" || row.user.deletedAt) { clearSessionCookies(res); throw unauthorized("Session expired"); }
  // L-1: claim the token with ONE conditional write. Exactly one of any number of parallel requests carrying
  // the same cookie sees count === 1 and may mint the next token. A loser (e.g. a second tab firing at the same
  // instant) gets a retryable error and must NOT revoke the family: its browser already holds, or is about to
  // receive, the winner's new cookie.
  const claimed = await prisma.refreshToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (claimed.count !== 1) throw new AppError(401, "REFRESH_RACE", "Your session was just refreshed in another tab. Retry the request.");
  await startSession(res, row.user, row.familyId);
  ok(res, { user: publicUser(row.user) });
}));

authRouter.post("/logout", wrap(async (req, res) => {
  const token = refreshTokenFrom(req);
  if (token) await prisma.refreshToken.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });
  clearSessionCookies(res);
  ok(res, { loggedOut: true });
}));

authRouter.get("/me", authenticate, wrap(async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, include: { studentProfile: { select: { onboardingDone: true } } } });
  ok(res, { ...publicUser(user), onboardingDone: user.studentProfile?.onboardingDone ?? null });
}));

authRouter.post("/verify-email", authLimiter, authenticate, wrap(async (req, res) => {
  const { code } = body(req, verifyEmailSchema);
  const row = await prisma.oneTimeToken.findFirst({ where: { userId: req.user!.id, type: "EMAIL_VERIFY", usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!row || row.attempts >= 5) throw new AppError(400, "CODE_INVALID", "That code is invalid or has expired. Request a new one.");
  if (row.tokenHash !== sha256(code)) {
    await prisma.oneTimeToken.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    throw new AppError(400, "CODE_INVALID", "That code is incorrect.");
  }
  await prisma.$transaction([
    prisma.oneTimeToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: req.user!.id }, data: { emailVerifiedAt: new Date() } }),
  ]);
  ok(res, { emailVerified: true });
}));

authRouter.post("/resend-verification", authLimiter, authenticate, wrap(async (req, res) => {
  const code = await createVerification(req.user!.id, req.user!.email);
  ok(res, { sent: true, ...(env.EXPOSE_DEV_TOKENS ? { devVerificationCode: code } : {}) });
}));

authRouter.post("/forgot", authLimiter, wrap(async (req, res) => {
  const { email } = body(req, forgotSchema);
  const user = await prisma.user.findUnique({ where: { email } });
  let devToken: string | undefined;
  if (user && user.status === "ACTIVE" && !user.deletedAt) {
    const secret = randomToken(32);
    // L-3: issuing a new reset link invalidates every earlier unused one, so only the newest email works.
    const [, row] = await prisma.$transaction([
      prisma.oneTimeToken.updateMany({ where: { userId: user.id, type: "PASSWORD_RESET", usedAt: null }, data: { usedAt: new Date() } }),
      prisma.oneTimeToken.create({ data: { userId: user.id, type: "PASSWORD_RESET", tokenHash: sha256(secret), expiresAt: new Date(Date.now() + 30 * 60_000) } }),
    ]);
    devToken = `${row.id}.${secret}`;
    const resetUrl = `${env.FRONTEND_URL.replace(/\/$/, "")}/#/reset?token=${encodeURIComponent(devToken)}`;
    void sendMail(user.email, "Reset your Raah.AI password", `Use this secure link to choose a new password (valid 30 minutes):\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`).catch((e) => log.error("reset mail failed", { userId: user.id, error: String(e) }));
  }
  // Same response whether or not the account exists, to avoid account enumeration.
  ok(res, { message: "If an account exists for that email, a reset link has been sent.", ...(env.EXPOSE_DEV_TOKENS && devToken ? { devResetToken: devToken } : {}) });
}));

authRouter.post("/reset", authLimiter, wrap(async (req, res) => {
  const { token, password } = body(req, resetSchema);
  const [id, secret] = token.split(".");
  const row = id && secret ? await prisma.oneTimeToken.findUnique({ where: { id } }) : null;
  if (!row || row.type !== "PASSWORD_RESET" || row.usedAt || row.expiresAt < new Date() || row.tokenHash !== sha256(secret!)) {
    throw new AppError(400, "TOKEN_INVALID", "This reset link is invalid or has expired.");
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await argon2.hash(password, ARGON) } }),
    prisma.oneTimeToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await audit(req, row.userId, "auth.password_reset", "user", row.userId);
  clearSessionCookies(res);
  ok(res, { reset: true });
}));
