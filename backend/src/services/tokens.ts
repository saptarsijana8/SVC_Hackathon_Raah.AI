import jwt from "jsonwebtoken";
import type { Response } from "express";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { randomToken, sha256 } from "../utils/crypto.js";
import type { Role } from "../generated/prisma/client.js";

export const ACCESS_COOKIE = "raah_access";
export const REFRESH_COOKIE = "raah_refresh";
export const CSRF_COOKIE = "raah_csrf";

export interface AccessClaims { sub: string; role: Role }

export const signAccess = (userId: string, role: Role) =>
  jwt.sign({ sub: userId, role } satisfies AccessClaims, env.JWT_ACCESS_SECRET, { expiresIn: `${env.ACCESS_TTL_MIN}m`, algorithm: "HS256" });

export function verifyAccess(token: string): AccessClaims | null {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] }) as AccessClaims;
  } catch {
    return null;
  }
}

/** Create a refresh token (opaque, stored hashed). Pass familyId to continue a rotation chain. */
export async function issueRefresh(userId: string, familyId?: string) {
  const token = randomToken(48);
  const expiresAt = new Date(Date.now() + env.REFRESH_TTL_DAYS * 86_400_000);
  const row = await prisma.refreshToken.create({
    data: { userId, tokenHash: sha256(token), familyId: familyId ?? crypto.randomUUID(), expiresAt },
  });
  return { token, expiresAt, familyId: row.familyId };
}

const base = () => ({ secure: env.COOKIE_SECURE, sameSite: env.COOKIE_SAMESITE as "lax" | "strict" | "none", path: "/" });

export function setSessionCookies(res: Response, access: string, refresh: { token: string; expiresAt: Date }) {
  res.cookie(ACCESS_COOKIE, access, { ...base(), httpOnly: true, maxAge: env.ACCESS_TTL_MIN * 60_000 });
  res.cookie(REFRESH_COOKIE, refresh.token, { ...base(), httpOnly: true, path: "/api/v1/auth", expires: refresh.expiresAt });
  // Double-submit CSRF token: readable by the SPA, which echoes it in the X-CSRF-Token header.
  res.cookie(CSRF_COOKIE, randomToken(24), { ...base(), httpOnly: false, expires: refresh.expiresAt });
}

export function clearSessionCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...base() });
  res.clearCookie(REFRESH_COOKIE, { ...base(), path: "/api/v1/auth" });
  res.clearCookie(CSRF_COOKIE, { ...base() });
}
