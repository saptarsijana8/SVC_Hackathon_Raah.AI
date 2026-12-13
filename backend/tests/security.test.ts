import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "./helpers.js";

describe("HTTP hardening", () => {
  it("sets secure headers and hides the framework", async () => {
    const r = await request(app).get("/api/v1/health");
    expect(r.status).toBe(200);
    expect(r.headers["x-powered-by"]).toBeUndefined();
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
    expect(r.headers["content-security-policy"]).toBeDefined();
  });
  it("rejects oversized bodies, malformed JSON and unknown routes with safe errors", async () => {
    const big = await request(app).post("/api/v1/auth/login").send({ email: "a@b.com", password: "x".repeat(200_000) });
    expect(big.status).toBe(413);
    const bad = await request(app).post("/api/v1/auth/login").set("Content-Type", "application/json").send("{not json");
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("BAD_JSON");
    const nf = await request(app).get("/api/v1/nope");
    expect(nf.status).toBe(404);
    expect(nf.body).toMatchObject({ success: false, error: { code: "NOT_FOUND" } });
  });
  it("only allows configured CORS origins", async () => {
    const ok = await request(app).get("/api/v1/health").set("Origin", "http://localhost:5173");
    expect(ok.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(ok.headers["access-control-allow-credentials"]).toBe("true");
    const evil = await request(app).get("/api/v1/health").set("Origin", "https://evil.example");
    expect(evil.headers["access-control-allow-origin"]).toBeUndefined();
  });
  it("does not leak stack traces or SQL in validation errors", async () => {
    const r = await request(app).post("/api/v1/auth/login").send({ email: "'; DROP TABLE \"User\"; --", password: "x" });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).not.toMatch(/prisma|stack|select/i);
  });
  it("SQL-injection style input is treated as plain data", async () => {
    const r = await request(app).post("/api/v1/auth/login").send({ email: "admin@x.com' OR '1'='1", password: "whatever1" });
    expect(r.status).toBe(400);
  });
});
