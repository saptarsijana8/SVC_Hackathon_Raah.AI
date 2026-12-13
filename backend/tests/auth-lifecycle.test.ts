// M-4 / L-1 / L-3 / L-4: token handling, atomic refresh, reset-token invalidation.
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/db.js";
import { PASSWORD, app, cookieValue, makeUser, resetDb } from "./helpers.js";

const api = (p: string) => `/api/v1${p}`;
beforeEach(async () => { await resetDb(); await makeUser("STUDENT", "s@x.com"); });

describe("M-4 access token is never returned in a JSON body", () => {
  it("register, login and refresh responses carry no accessToken (cookie only)", async () => {
    const reg = await request(app).post(api("/auth/register")).send({ name: "New One", email: "n@x.com", password: PASSWORD, acceptTerms: true });
    const login = await request(app).post(api(`/auth/login`)).send({ email: "s@x.com", password: PASSWORD });
    const refresh = await request(app).post(api("/auth/refresh")).send({ refreshToken: cookieValue(login, "raah_refresh") });
    for (const r of [reg, login, refresh]) {
      expect(JSON.stringify(r.body)).not.toMatch(/accessToken|eyJ/);
      expect(cookieValue(r, "raah_access")).toBeTruthy();
    }
  });
  it("with the bearer path off (the production default) an Authorization header authenticates nothing", async () => {
    vi.resetModules(); vi.stubEnv("ALLOW_BEARER_AUTH", "false");
    const { createApp } = await import("../src/app.js");
    const strict = createApp();
    const login = await request(strict).post(api("/auth/login")).send({ email: "s@x.com", password: PASSWORD });
    const token = cookieValue(login, "raah_access");
    expect((await request(strict).get(api("/auth/me")).set("Authorization", `Bearer ${token}`)).status).toBe(401);
    expect((await request(strict).get(api("/auth/me")).set("Cookie", `raah_access=${token}`)).status).toBe(200);
    // a body refreshToken is ignored too
    expect((await request(strict).post(api("/auth/refresh")).send({ refreshToken: cookieValue(login, "raah_refresh") })).status).toBe(401);
    vi.unstubAllEnvs();
  });
});

describe("L-1 atomic refresh rotation", () => {
  const freshApp = async (env: Record<string, string>) => { vi.resetModules(); for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v); return (await import("../src/app.js")).createApp(); };

  it("of 8 parallel refreshes with one token exactly one succeeds, the rest fail harmlessly, and the family survives", async () => {
    const strictApp = await freshApp({ REFRESH_RACE_GRACE_MS: "3000" });
    const login = await request(strictApp).post(api("/auth/login")).send({ email: "s@x.com", password: PASSWORD });
    const token = cookieValue(login, "raah_refresh");
    const rs = await Promise.all(Array.from({ length: 8 }, () => request(strictApp).post(api("/auth/refresh")).send({ refreshToken: token })));
    const winners = rs.filter((r) => r.status === 200);
    expect(winners).toHaveLength(1);
    for (const r of rs.filter((r) => r.status !== 200)) { expect(r.status).toBe(401); expect(r.body.error.code).toBe("REFRESH_RACE"); }
    // the winner's new token still works: a lost race did not revoke the family
    const next = cookieValue(winners[0]!, "raah_refresh");
    expect((await request(strictApp).post(api("/auth/refresh")).send({ refreshToken: next })).status).toBe(200);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1); // one live token per family
    vi.unstubAllEnvs();
  });

  it("a replay AFTER the grace window is theft: the whole family is revoked", async () => {
    const a = await freshApp({ REFRESH_RACE_GRACE_MS: "3000" });
    const login = await request(a).post(api("/auth/login")).send({ email: "s@x.com", password: PASSWORD });
    const old = cookieValue(login, "raah_refresh");
    const r1 = await request(a).post(api("/auth/refresh")).send({ refreshToken: old });
    expect(r1.status).toBe(200);
    await prisma.refreshToken.updateMany({ where: { revokedAt: { not: null } }, data: { revokedAt: new Date(Date.now() - 60_000) } });
    expect((await request(a).post(api("/auth/refresh")).send({ refreshToken: old })).status).toBe(401);
    expect((await request(a).post(api("/auth/refresh")).send({ refreshToken: cookieValue(r1, "raah_refresh") })).status).toBe(401);
    vi.unstubAllEnvs();
  });

  it("with the default strict setting (grace 0) an immediate replay still revokes the family", async () => {
    const login = await request(app).post(api("/auth/login")).send({ email: "s@x.com", password: PASSWORD });
    const old = cookieValue(login, "raah_refresh");
    const r1 = await request(app).post(api("/auth/refresh")).send({ refreshToken: old });
    expect((await request(app).post(api("/auth/refresh")).send({ refreshToken: old })).status).toBe(401);
    expect((await request(app).post(api("/auth/refresh")).send({ refreshToken: cookieValue(r1, "raah_refresh") })).status).toBe(401);
  });
});

describe("L-3 older reset tokens are invalidated", () => {
  it("only the most recent reset link works", async () => {
    const first = (await request(app).post(api("/auth/forgot")).send({ email: "s@x.com" })).body.data.devResetToken as string;
    const second = (await request(app).post(api("/auth/forgot")).send({ email: "s@x.com" })).body.data.devResetToken as string;
    const old = await request(app).post(api("/auth/reset")).send({ token: first, password: "Brand-new-pass1" });
    expect(old.status).toBe(400);
    expect((await request(app).post(api("/auth/reset")).send({ token: second, password: "Brand-new-pass1" })).status).toBe(200);
  });
});

describe("L-4 account deletion needs the password", () => {
  it("wrong password is refused, counts toward the per-account lock, and the account survives", async () => {
    vi.resetModules(); vi.stubEnv("LOGIN_MAX_FAILURES", "2");
    const strict = (await import("../src/app.js")).createApp();
    const login = await request(strict).post(api("/auth/login")).send({ email: "s@x.com", password: PASSWORD });
    const h = { Authorization: `Bearer ${cookieValue(login, "raah_access")}` };
    const del = (password?: string) => request(strict).delete(api("/students/me")).set(h).send({ confirm: "DELETE", ...(password ? { password } : {}) });
    expect((await del()).status).toBe(400);
    expect((await del("wrong-pass-1")).body.error.code).toBe("PASSWORD_INCORRECT");
    expect((await del("wrong-pass-2")).body.error.code).toBe("PASSWORD_INCORRECT");
    expect((await del(PASSWORD)).body.error.code).toBe("LOGIN_LOCKED"); // brute force via this route is bounded
    expect(await prisma.user.count({ where: { email: "s@x.com" } })).toBe(1);
    vi.unstubAllEnvs();
  });
});
