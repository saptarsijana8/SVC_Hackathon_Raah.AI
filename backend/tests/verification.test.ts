// M-1: unverified students cannot use student features, uploads or AI routes.
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { PASSWORD, app, login, makeUser, makePdf, resetDb, type Client } from "./helpers.js";

let unverified: Client;
beforeAll(async () => {
  await resetDb();
  await makeUser("STUDENT", "new@x.com", { verified: false });
  await makeUser("TEACHER", "t@x.com");
  unverified = await login("new@x.com");
});

const gated: [string, string][] = [
  ["get", "/students/me"], ["get", "/students/dashboard"], ["get", "/students/academics"], ["put", "/students/me"],
  ["get", "/admissions/references"], ["post", "/admissions/chat"], ["post", "/admissions/recommend"], ["get", "/admissions/shortlist"],
  ["post", "/resumes/upload"], ["get", "/resumes/history"], ["post", "/resumes/00000000-0000-0000-0000-000000000000/analyze"],
  ["get", "/careers/assessment"], ["post", "/careers/recommend"],
  ["get", "/learning-paths"], ["post", "/learning-paths/generate"],
  ["post", "/interviews/start"], ["get", "/interviews/history"],
  ["get", "/performance/overview"], ["post", "/performance/predict"],
];

describe("M-1 email verification gate", () => {
  it.each(gated)("%s %s -> 403 EMAIL_NOT_VERIFIED for an unverified student", async (method, url) => {
    const r = await (unverified as any)[method](url).send({});
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("an unverified upload is rejected before any file is stored", async () => {
    const r = await unverified.post("/resumes/upload").attach("file", makePdf(["x".repeat(300)]), { filename: "r.pdf", contentType: "application/pdf" });
    expect(r.status).toBe(403);
  });

  it("session, verification, export and deletion stay reachable", async () => {
    expect((await unverified.get("/auth/me")).status).toBe(200);
    expect((await unverified.post("/auth/resend-verification")).status).toBe(200);
    expect((await unverified.get("/students/me/export")).status).toBe(200);
  });

  it("verifying the address opens the gate", async () => {
    const r = await request(app).post("/api/v1/auth/resend-verification").set({ Authorization: `Bearer ${unverified.token}` });
    const code = r.body.data.devVerificationCode as string;
    expect((await unverified.post("/auth/verify-email").send({ code })).status).toBe(200);
    expect((await unverified.get("/students/dashboard")).status).toBe(200);
  });

  it("teachers (admin-created, pre-verified) are not affected", async () => {
    const t = await login("t@x.com");
    expect((await t.get("/teachers/overview")).status).toBe(200);
  });

  it("an unverified student can delete their own account", async () => {
    await makeUser("STUDENT", "bye@x.com", { verified: false });
    const c = await login("bye@x.com");
    const r = await c.del("/students/me").send({ confirm: "DELETE", password: PASSWORD });
    expect(r.status).toBe(200);
  });
});
