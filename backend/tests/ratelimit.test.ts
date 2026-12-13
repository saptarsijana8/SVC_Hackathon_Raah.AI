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
