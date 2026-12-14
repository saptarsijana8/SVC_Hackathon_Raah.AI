// Email verification removed for hackathon demo (no SMTP server available).
// Newly registered students are auto-verified and can access student routes immediately.
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { PASSWORD, app, login, makeUser, resetDb, type Client } from "./helpers.js";

let student: Client;
beforeAll(async () => {
  await resetDb();
  await makeUser("STUDENT", "new@x.com", { verified: false });
  await makeUser("TEACHER", "t@x.com");
  student = await login("new@x.com");
});

describe("Email verification (disabled for demo)", () => {
  it("newly registered students are auto-verified", async () => {
    const r = await request(app).post("/api/v1/auth/register").send({
      name: "Demo Student",
      email: "demo-auto@x.com",
      password: PASSWORD,
      acceptTerms: true,
    });
    expect(r.status).toBe(201);
    expect(r.body.data.user.emailVerified).toBe(true);
  });

  it("students can access student routes without email verification", async () => {
    expect((await student.get("/students/me")).status).toBe(200);
    expect((await student.get("/students/dashboard")).status).toBe(200);
    expect((await student.get("/admissions/references")).status).toBe(200);
  });

  it("teachers are not affected", async () => {
    const t = await login("t@x.com");
    expect((await t.get("/teachers/overview")).status).toBe(200);
  });
});
