import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db.js";
import { ACCESS_COOKIE, verifyAccess } from "../services/tokens.js";
import { forbidden, unauthorized, wrap } from "../utils/errors.js";
import type { Role } from "../generated/prisma/client.js";

export interface AuthUser { id: string; role: Role; email: string; name: string }
declare module "express-serve-static-core" {
  interface Request { user?: AuthUser }
}

/** Accepts `Authorization: Bearer` (API clients/tests) or the HttpOnly access cookie (browser). */
export const authenticate = wrap(async (req, _res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : (req.cookies?.[ACCESS_COOKIE] as string | undefined);
  if (!token) throw unauthorized();
  const claims = verifyAccess(token);
  if (!claims) throw unauthorized("Session expired or invalid");
  // Re-read the user so disabling/deleting an account or changing a role takes effect immediately.
  const user = await prisma.user.findUnique({ where: { id: claims.sub } });
  if (!user || user.deletedAt || user.status !== "ACTIVE") throw unauthorized("Account unavailable");
  req.user = { id: user.id, role: user.role, email: user.email, name: user.name };
  next();
});

export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(forbidden());
  next();
};
