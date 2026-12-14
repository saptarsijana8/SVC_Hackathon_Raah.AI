import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { env } from "../src/config/env.js";
import { PASSWORD, app, login, makeUser, resetDb, type Client } from "./helpers.js";

const originalFlag = env.EMAIL_VERIFICATION_REQUIRED;
let unverified: Client;

beforeAll(async () => {
  await resetDb();
  await makeUser("STUDENT", "new@x.com", { verified: false });
  await makeUser("TEACHER", "t@x.com");
  unverified = await login("new@x.com");
});

afterAll(() => {
  (env as { EMAIL_VERIFICATION_REQUIRED: boolean }).EMAIL_VERIFICATION_REQUIRED = originalFlag;
});

describe("EMAIL_VERIFICATION_REQUIRED = false (demo mode)", () => {
  it("auto-verifies newly registered students", async () => {
    (env as { EMAIL_VERIFICATION_REQUIRED: boolean }).EMAIL_VERIFICATION_REQUIRED = false;
    const r = await request(app).post("/api/v1/auth/register").send({
      name: "Demo Student",
      email: "demo-auto@x.com",
      password: PASSWORD,
      acceptTerms: true,
    });
    expect(r.status).toBe(201);
    expect(r.body.data.user.emailVerified).toBe(true);
  });

  it("allows unverified students to access student routes", async () => {
    (env as { EMAIL_VERIFICATION_REQUIRED: boolean }).EMAIL_VERIFICATION_REQUIRED = false;
    expect((await unverified.get("/students/me")).status).toBe(200);
    expect((await unverified.get("/students/dashboard")).status).toBe(200);
  });
});

describe("EMAIL_VERIFICATION_REQUIRED = true (enforced mode)", () => {
  it("leaves newly registered students unverified", async () => {
    (env as { EMAIL_VERIFICATION_REQUIRED: boolean }).EMAIL_VERIFICATION_REQUIRED = true;
    const r = await request(app).post("/api/v1/auth/register").send({
      name: "Enforced Student",
      email: "enforced@x.com",
      password: PASSWORD,
      acceptTerms: true,
    });
    expect(r.status).toBe(201);
    expect(r.body.data.user.emailVerified).toBe(false);
  });

  it("returns 403 EMAIL_NOT_VERIFIED for unverified students", async () => {
    (env as { EMAIL_VERIFICATION_REQUIRED: boolean }).EMAIL_VERIFICATION_REQUIRED = true;
    const r = await unverified.get("/students/dashboard");
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("verifying the email opens the gate", async () => {
    (env as { EMAIL_VERIFICATION_REQUIRED: boolean }).EMAIL_VERIFICATION_REQUIRED = true;
    const resend = await request(app)
      .post("/api/v1/auth/resend-verification")
      .set({ Authorization: `Bearer ${unverified.token}` });
    const code = resend.body.data.devVerificationCode as string;
    expect((await unverified.post("/auth/verify-email").send({ code })).status).toBe(200);
    expect((await unverified.get("/students/dashboard")).status).toBe(200);
  });

  it("teachers are not affected", async () => {
    (env as { EMAIL_VERIFICATION_REQUIRED: boolean }).EMAIL_VERIFICATION_REQUIRED = true;
    const t = await login("t@x.com");
    expect((await t.get("/teachers/overview")).status).toBe(200);
  });
});
