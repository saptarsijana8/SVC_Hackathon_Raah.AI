// H-3 (per-account lock, trusted-proxy handling). H-2 limiter scoping is covered in the same file below.
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PASSWORD, makeUser, resetDb } from "./helpers.js";

type AppFactory = typeof import("../src/app.js").createApp;
async function freshApp(env: Record<string, string>, options?: Parameters<AppFactory>[0]) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const { createApp } = await import("../src/app.js");
  return createApp(options);
}

beforeAll(resetDb);
beforeEach(async () => { await resetDb(); });
afterAll(() => vi.unstubAllEnvs());

describe("H-3 per-account failed-login counting", () => {
  it("locks an email after the configured failures, regardless of source IP, and even for the right password", async () => {
    await makeUser("STUDENT", "victim@x.com");
    const app = await freshApp({ LOGIN_MAX_FAILURES: "3", RATE_LIMIT_AUTH_MAX: "10000" });
    for (let i = 0; i < 3; i++) {
      const r = await request(app).post("/api/v1/auth/login").set("X-Forwarded-For", `198.51.100.${i}`).send({ email: "victim@x.com", password: "wrong-pass-1" });
      expect(r.status).toBe(401);
    }
    const locked = await request(app).post("/api/v1/auth/login").send({ email: "victim@x.com", password: PASSWORD });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe("LOGIN_LOCKED");
  });

  it("treats unknown emails exactly like real ones (no enumeration through the lock)", async () => {
    await makeUser("STUDENT", "real@x.com");
    const app = await freshApp({ LOGIN_MAX_FAILURES: "2", RATE_LIMIT_AUTH_MAX: "10000" });
    const statuses = async (email: string) => {
      const out: number[] = [];
      for (let i = 0; i < 3; i++) out.push((await request(app).post("/api/v1/auth/login").send({ email, password: "wrong-pass-1" })).status);
      return out;
    };
    expect(await statuses("real@x.com")).toEqual([401, 401, 429]);
    expect(await statuses("ghost@x.com")).toEqual([401, 401, 429]);
  });

  it("a successful sign-in clears the counter", async () => {
    await makeUser("STUDENT", "ok@x.com");
    const app = await freshApp({ LOGIN_MAX_FAILURES: "3", RATE_LIMIT_AUTH_MAX: "10000" });
    for (let i = 0; i < 2; i++) await request(app).post("/api/v1/auth/login").send({ email: "ok@x.com", password: "wrong-pass-1" });
    expect((await request(app).post("/api/v1/auth/login").send({ email: "ok@x.com", password: PASSWORD })).status).toBe(200);
    for (let i = 0; i < 2; i++) expect((await request(app).post("/api/v1/auth/login").send({ email: "ok@x.com", password: "wrong-pass-1" })).status).toBe(401);
  });

  it("does not leak the lock across different emails", async () => {
    await makeUser("STUDENT", "a@x.com"); await makeUser("STUDENT", "b@x.com");
    const app = await freshApp({ LOGIN_MAX_FAILURES: "2", RATE_LIMIT_AUTH_MAX: "10000" });
    for (let i = 0; i < 2; i++) await request(app).post("/api/v1/auth/login").send({ email: "a@x.com", password: "wrong-pass-1" });
    expect((await request(app).post("/api/v1/auth/login").send({ email: "b@x.com", password: PASSWORD })).status).toBe(200);
  });
});

describe("H-3 trusted proxy hops and X-Forwarded-For", () => {
  it("with no trusted proxy, a rotating X-Forwarded-For header cannot evade the limiter", async () => {
    const app = await freshApp({ RATE_LIMIT_GENERAL_MAX: "3" }, { trustProxyHops: 0 });
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await request(app).get("/api/v1/health").set("X-Forwarded-For", `203.0.113.${i}`)).status);
    expect(codes.slice(0, 3).every((c) => c === 200)).toBe(true);
    expect(codes.slice(3)).toEqual([429, 429]);
  });

  it("with one trusted hop, only the proxy-observed (last) entry is used, so client-supplied entries are ignored", async () => {
    const app = await freshApp({ RATE_LIMIT_GENERAL_MAX: "3" }, { trustProxyHops: 1 });
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await request(app).get("/api/v1/health").set("X-Forwarded-For", `203.0.113.${i}, 192.0.2.50`)).status);
    expect(codes.slice(3)).toEqual([429, 429]);
  });

  it("with one trusted hop, distinct proxy-observed clients get separate budgets", async () => {
    const app = await freshApp({ RATE_LIMIT_GENERAL_MAX: "2" }, { trustProxyHops: 1 });
    for (let i = 0; i < 2; i++) expect((await request(app).get("/api/v1/health").set("X-Forwarded-For", "192.0.2.1")).status).toBe(200);
    expect((await request(app).get("/api/v1/health").set("X-Forwarded-For", "192.0.2.1")).status).toBe(429);
    expect((await request(app).get("/api/v1/health").set("X-Forwarded-For", "192.0.2.2")).status).toBe(200);
  });

  it("the compose file publishes no host port for the backend and nginx overwrites X-Forwarded-For", async () => {
    const { readFileSync } = await import("node:fs");
    const compose = readFileSync(new URL("../../docker-compose.yml", import.meta.url), "utf8");
    const backend = compose.slice(compose.indexOf("\n  backend:"), compose.indexOf("\n  frontend:"));
    expect(backend).not.toMatch(/^\s+ports:/m);
    const nginx = readFileSync(new URL("../../frontend/nginx.conf", import.meta.url), "utf8");
    expect(nginx).toMatch(/X-Forwarded-For \$remote_addr;/);
    expect(nginx).not.toMatch(/proxy_add_x_forwarded_for/);
  });
});

describe("H-2 limiter scoping on /auth/*", () => {
  const post = (app: any, path: string, bodyObj: object = {}, extra: Record<string, string> = {}) => request(app).post(`/api/v1/auth${path}`).set(extra).send(bodyObj);

  it("session housekeeping (/me, /refresh, /logout) is not subject to the strict auth budget", async () => {
    const app = await freshApp({ RATE_LIMIT_AUTH_MAX: "3", RATE_LIMIT_GENERAL_MAX: "100000" });
    for (let i = 0; i < 30; i++) expect((await request(app).get("/api/v1/auth/me")).status).toBe(401); // never 429
    for (let i = 0; i < 30; i++) expect((await post(app, "/refresh")).status).toBe(401);
    for (let i = 0; i < 30; i++) expect((await post(app, "/logout")).status).toBe(200);
  });

  it.each([
    ["/register", { name: "Zed", email: "zed@x.com", password: "Passw0rd-test", acceptTerms: true }],
    ["/forgot", { email: "nobody@x.com" }],
    ["/reset", { token: "a.b", password: "Passw0rd-test2" }],
  ])("%s uses the strict limiter", async (path, payload) => {
    const app = await freshApp({ RATE_LIMIT_AUTH_MAX: "3", RATE_LIMIT_GENERAL_MAX: "100000" });
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await post(app, path, { ...payload, ...(path === "/register" ? { email: `z${i}@x.com` } : {}) })).status);
    expect(codes.slice(3)).toEqual([429, 429]);
    expect(codes.slice(0, 3).every((c) => c !== 429)).toBe(true);
  });

  it("verify-email and resend-verification use the strict limiter", async () => {
    await makeUser("STUDENT", "v@x.com");
    const app = await freshApp({ RATE_LIMIT_AUTH_MAX: "3", RATE_LIMIT_GENERAL_MAX: "100000", LOGIN_MAX_FAILURES: "100" });
    const login = await post(app, "/login", { email: "v@x.com", password: PASSWORD });
    const h = { Authorization: `Bearer ${login.body.data.accessToken}` };
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await post(app, "/resend-verification", {}, h)).status);
    expect(codes.slice(3)).toEqual([429, 429]);
    const codes2: number[] = [];
    for (let i = 0; i < 5; i++) codes2.push((await post(app, "/verify-email", { code: "000000" }, h)).status);
    expect(codes2.slice(3)).toEqual([429, 429]);
  });

  it("login is keyed by IP + email: a class behind one IP can all sign in, but one account cannot be hammered from it", async () => {
    await makeUser("STUDENT", "c1@x.com"); await makeUser("STUDENT", "c2@x.com"); await makeUser("STUDENT", "c3@x.com");
    const app = await freshApp({ RATE_LIMIT_AUTH_MAX: "2", RATE_LIMIT_GENERAL_MAX: "100000", LOGIN_MAX_FAILURES: "100" });
    for (const e of ["c1@x.com", "c2@x.com", "c3@x.com"]) expect((await post(app, "/login", { email: e, password: PASSWORD })).status).toBe(200);
    // c1 has already used 1 of its 2 slots above (the successful sign-in counts too).
    expect((await post(app, "/login", { email: "c1@x.com", password: "wrong-pass-1" })).status).toBe(401);
    expect((await post(app, "/login", { email: "c1@x.com", password: "wrong-pass-1" })).status).toBe(429);
    // Email casing/whitespace cannot be used to mint a fresh budget.
    expect((await post(app, "/login", { email: "  C1@X.com ", password: "wrong-pass-1" })).status).toBe(429);
    // ...while a different account from the same IP is unaffected.
    expect((await post(app, "/login", { email: "c2@x.com", password: PASSWORD })).status).toBe(200);
  });
});
