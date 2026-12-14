import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { ACCESS_COOKIE, verifyAccess } from "../services/tokens.js";
import { AppError, forbidden, unauthorized, wrap } from "../utils/errors.js";
import type { Role } from "../generated/prisma/client.js";

export interface AuthUser { id: string; role: Role; email: string; name: string; emailVerified: boolean }
declare module "express-serve-static-core" {
  interface Request { user?: AuthUser }
}

/** Authenticates with the HttpOnly access cookie (browser). `Authorization: Bearer` is honoured only when ALLOW_BEARER_AUTH=true. */
export const authenticate = wrap(async (req, _res, next) => {
  // Bearer tokens are a non-browser path and only exist when ALLOW_BEARER_AUTH is on (tests / API clients).
  const header = env.ALLOW_BEARER_AUTH ? req.headers.authorization : undefined;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : (req.cookies?.[ACCESS_COOKIE] as string | undefined);
  if (!token) throw unauthorized();
  const claims = verifyAccess(token);
  if (!claims) throw unauthorized("Session expired or invalid");
  // Re-read the user so disabling/deleting an account or changing a role takes effect immediately.
  const user = await prisma.user.findUnique({ where: { id: claims.sub } });
  if (!user || user.deletedAt || user.status !== "ACTIVE") throw unauthorized("Account unavailable");
  req.user = { id: user.id, role: user.role, email: user.email, name: user.name, emailVerified: Boolean(user.emailVerifiedAt) };
  next();
});

export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(forbidden());
  next();
};

/**
 * M-1: student features, uploads and AI routes require a verified email address.
 * Teachers and admins are created by an administrator (pre-verified), so only STUDENT accounts are gated.
 * Mount after `authenticate`. /auth/me, /auth/verify-email, /auth/resend-verification and a student's own
 * data export / account deletion deliberately stay reachable while unverified.
 */
export const requireVerifiedStudent = (req: Request, _res: Response, next: NextFunction) => {
  if (env.EMAIL_VERIFICATION_REQUIRED && req.user?.role === "STUDENT" && !req.user.emailVerified) {
    return next(new AppError(403, "EMAIL_NOT_VERIFIED", "Please verify your email address to use this feature."));
  }
  next();
};
