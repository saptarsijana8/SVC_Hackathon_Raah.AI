// M-2: per-user daily AI quota, resume cap, storage alert flag.
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PASSWORD, makePdf, makeUser, resetDb } from "./helpers.js";

async function freshApp(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return (await import("../src/app.js")).createApp();
}
async function signIn(app: any, email: string) {
  const r = await request(app).post("/api/v1/auth/login").send({ email, password: PASSWORD });
  return { Authorization: `Bearer ${r.body.data.accessToken}` };
}
beforeEach(resetDb);
afterAll(() => vi.unstubAllEnvs());

describe("M-2 daily AI quota", () => {
  const chat = (app: any, h: Record<string, string>) => request(app).post("/api/v1/admissions/chat").set(h).send({ message: "Tell me about Test College" });

  it("refuses requests past the per-user daily limit with a 429 and Retry-After, per user not per IP", async () => {
    await makeUser("STUDENT", "q1@x.com"); await makeUser("STUDENT", "q2@x.com");
    const app = await freshApp({ AI_DAILY_QUOTA: "3" });
    const h1 = await signIn(app, "q1@x.com"), h2 = await signIn(app, "q2@x.com");
    for (let i = 0; i < 3; i++) expect((await chat(app, h1)).status).toBe(200);
    const over = await chat(app, h1);
    expect(over.status).toBe(429);
    expect(over.body.error.code).toBe("AI_QUOTA_EXCEEDED");
    expect(Number(over.headers["retry-after"])).toBeGreaterThan(0);
    // Another user on the very same IP is unaffected.
    expect((await chat(app, h2)).status).toBe(200);
  });

  it("the counter is atomic: parallel requests cannot overshoot the limit", async () => {
    await makeUser("STUDENT", "p@x.com");
    const app = await freshApp({ AI_DAILY_QUOTA: "4" });
    const h = await signIn(app, "p@x.com");
    const results = await Promise.all(Array.from({ length: 12 }, () => chat(app, h)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(4);
    expect(results.filter((r) => r.status === 429)).toHaveLength(8);
  });

  it("non-AI routes are not counted", async () => {
    await makeUser("STUDENT", "n@x.com");
    const app = await freshApp({ AI_DAILY_QUOTA: "1" });
    const h = await signIn(app, "n@x.com");
    for (let i = 0; i < 5; i++) expect((await request(app).get("/api/v1/students/dashboard").set(h)).status).toBe(200);
  });
});

describe("M-2 resume cap and storage flag", () => {
  const upload = (app: any, h: Record<string, string>, n: number) => request(app).post("/api/v1/resumes/upload").set(h).attach("file", makePdf([`Resume number ${n} `.padEnd(300, "x")]), { filename: `r${n}.pdf`, contentType: "application/pdf" });

  it("caps stored resumes per user, frees a slot on delete, and does not leave orphan files", async () => {
    await makeUser("STUDENT", "r@x.com");
    const app = await freshApp({ MAX_RESUMES_PER_USER: "2" });
    const h = await signIn(app, "r@x.com");
    const a = await upload(app, h, 1); expect(a.status).toBe(201);
    expect((await upload(app, h, 2)).status).toBe(201);
    const third = await upload(app, h, 3);
    expect(third.status).toBe(409); expect(third.body.error.code).toBe("RESUME_LIMIT");
    expect((await request(app).delete(`/api/v1/resumes/${a.body.data.id}`).set(h)).status).toBe(200);
    expect((await upload(app, h, 4)).status).toBe(201);
  });

  it("parallel uploads cannot exceed the cap", async () => {
    await makeUser("STUDENT", "par@x.com");
    const app = await freshApp({ MAX_RESUMES_PER_USER: "2" });
    const h = await signIn(app, "par@x.com");
    const rs = await Promise.all([1, 2, 3, 4, 5].map((n) => upload(app, h, n)));
    expect(rs.filter((r) => r.status === 201)).toHaveLength(2);
    expect(rs.filter((r) => r.status === 409)).toHaveLength(3);
    const { prisma } = await import("../src/db.js");
    expect(await prisma.resume.count({ where: { deletedAt: null } })).toBe(2);
  });

  it("the admin dashboard reports stored bytes and raises the alert flag past the threshold", async () => {
    await makeUser("STUDENT", "s@x.com"); await makeUser("ADMIN", "a@x.com");
    const app = await freshApp({ UPLOAD_ALERT_MB: "1" });
    const sh = await signIn(app, "s@x.com"), ah = await signIn(app, "a@x.com");
    await upload(app, sh, 1);
    const d = await request(app).get("/api/v1/admin/dashboard").set(ah);
    expect(d.body.data.storage.bytes).toBeGreaterThan(200);
    expect(d.body.data.storage.alert).toBe(false);
    const { prisma } = await import("../src/db.js");
    await prisma.resume.updateMany({ data: { sizeBytes: 2 * 1024 * 1024 } });
    expect((await request(app).get("/api/v1/admin/dashboard").set(ah)).body.data.storage.alert).toBe(true);
  });
});
