import type { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { ACCESS_COOKIE, CSRF_COOKIE, REFRESH_COOKIE } from "../services/tokens.js";
import { AppError, forbidden } from "../utils/errors.js";
import { safeEqual } from "../utils/crypto.js";

const limitHandler = (_req: Request, _res: Response, next: NextFunction) =>
  next(new AppError(429, "RATE_LIMITED", "Too many requests. Please slow down and try again shortly."));

export const generalLimiter = rateLimit({ windowMs: 60_000, limit: env.RATE_LIMIT_GENERAL_MAX, standardHeaders: true, legacyHeaders: false, handler: limitHandler });
/** Strict budget for credential-handling routes only (register, forgot, reset, verify-email, resend-verification). Keyed by IP. */
export const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: env.RATE_LIMIT_AUTH_MAX, standardHeaders: true, legacyHeaders: false, handler: limitHandler });
/**
 * Login budget keyed by IP plus normalised email: a class behind one school NAT can all sign in
 * (different emails), while repeated guesses against one account from one address are still capped.
 * Per-account guessing from many addresses is bounded separately by the failed-login lock (loginGuard).
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: env.RATE_LIMIT_AUTH_MAX, standardHeaders: true, legacyHeaders: false, handler: limitHandler,
  keyGenerator: (req) => `${req.ip}|${typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 254) : ""}`,
});
export const aiLimiter = rateLimit({ windowMs: 60_000, limit: env.RATE_LIMIT_AI_MAX, standardHeaders: true, legacyHeaders: false, handler: limitHandler });

/**
 * CSRF protection (double-submit cookie). Applies only to cookie-authenticated, state-changing requests.
 * Bearer-authenticated requests (only possible when ALLOW_BEARER_AUTH is on) are not browser-ambient and are exempt.
 */
export function csrfProtect(req: Request, _res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (env.ALLOW_BEARER_AUTH && req.headers.authorization) return next();
  const usesCookieAuth = Boolean(req.cookies?.[ACCESS_COOKIE] || req.cookies?.[REFRESH_COOKIE]);
  if (!usesCookieAuth) return next();
  const cookie = req.cookies?.[CSRF_COOKIE] as string | undefined;
  const header = req.headers["x-csrf-token"];
  if (!cookie || typeof header !== "string" || !safeEqual(cookie, header)) return next(forbidden("Missing or invalid CSRF token"));
  next();
}
