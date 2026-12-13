import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { PASSWORD, app, login, makeUser, resetDb } from "./helpers.js";

const api = (p: string) => `/api/v1${p}`;
const reg = (email: string, over: object = {}) => request(app).post(api("/auth/register")).send({ name: "Test Student", email, password: PASSWORD, acceptTerms: true, ...over });

beforeAll(resetDb);

describe("registration", () => {
  it("creates a student, hashes the password, sets HttpOnly cookies", async () => {
    const r = await reg("new@x.com");
    expect(r.status).toBe(201);
    expect(r.body.data.user).toMatchObject({ email: "new@x.com", role: "STUDENT", emailVerified: false });
    const cookies = (r.headers["set-cookie"] as unknown as string[]).join(";");
    const access = (r.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_access="))!;
    const refresh = (r.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_refresh="))!;
    expect(access).toMatch(/HttpOnly/);
    expect(refresh).toMatch(/HttpOnly/);
    expect(refresh).toMatch(/Path=\/api\/v1\/auth/);
    expect(cookies).toMatch(/raah_csrf=[^;]+/);
    expect((r.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_csrf="))).not.toMatch(/HttpOnly/);
    const u = await prisma.user.findUniqueOrThrow({ where: { email: "new@x.com" } });
    expect(u.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await prisma.studentProfile.count({ where: { userId: u.id } })).toBe(1);
  });
  it("rejects duplicates, weak passwords, bad email and missing consent", async () => {
    expect((await reg("new@x.com")).status).toBe(409);
    expect((await reg("a@x.com", { password: "short1" })).status).toBe(400);
    expect((await reg("b@x.com", { password: "nodigitshere" })).status).toBe(400);
    expect((await reg("not-an-email")).status).toBe(400);
    const r = await reg("c@x.com", { acceptTerms: false });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("VALIDATION_ERROR");
  });
  it("cannot self-register as teacher or admin", async () => {
    const r = await reg("sneaky@x.com", { role: "ADMIN" });
    expect(r.body.data.user.role).toBe("STUDENT");
  });
});

describe("login and sessions", () => {
  it("logs in with correct credentials and rejects wrong ones identically", async () => {
    await makeUser("STUDENT", "s1@x.com");
    expect((await request(app).post(api("/auth/login")).send({ email: "s1@x.com", password: PASSWORD })).status).toBe(200);
    const bad = await request(app).post(api("/auth/login")).send({ email: "s1@x.com", password: "wrong-pass1" });
    const ghost = await request(app).post(api("/auth/login")).send({ email: "nobody@x.com", password: "wrong-pass1" });
    expect(bad.status).toBe(401);
    expect(ghost.status).toBe(401);
    expect(bad.body.error.message).toBe(ghost.body.error.message);
  });
  it("GET /auth/me needs a valid token; tampered and expired tokens are rejected", async () => {
    const c = await login("s1@x.com");
    expect((await c.get("/auth/me")).body.data.email).toBe("s1@x.com");
    expect((await request(app).get(api("/auth/me"))).status).toBe(401);
    expect((await request(app).get(api("/auth/me")).set("Authorization", `Bearer ${c.token}x`)).status).toBe(401);
    const forged = jwt.sign({ sub: c.user.id, role: "ADMIN" }, "some-other-secret-some-other-secret-1");
    expect((await request(app).get(api("/auth/me")).set("Authorization", `Bearer ${forged}`)).status).toBe(401);
    const expired = jwt.sign({ sub: c.user.id, role: "STUDENT" }, process.env.JWT_ACCESS_SECRET!, { expiresIn: -10 });
    expect((await request(app).get(api("/auth/me")).set("Authorization", `Bearer ${expired}`)).status).toBe(401);
  });
  it("a role claim inside the token cannot elevate privileges (role is read from the database)", async () => {
    const c = await login("s1@x.com");
    const elevated = jwt.sign({ sub: c.user.id, role: "ADMIN" }, process.env.JWT_ACCESS_SECRET!);
    expect((await request(app).get(api("/admin/users")).set("Authorization", `Bearer ${elevated}`)).status).toBe(403);
  });
  it("refresh rotates tokens and detects reuse of an old refresh token", async () => {
    const agent = request.agent(app);
    const l = await agent.post(api("/auth/login")).send({ email: "s1@x.com", password: PASSWORD });
    const csrf = (l.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_csrf="))!.split(";")[0].split("=")[1];
    const oldRefresh = (l.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_refresh="))!.split(";")[0].split("=")[1];
    const r1 = await agent.post(api("/auth/refresh")).set("X-CSRF-Token", csrf);
    expect(r1.status).toBe(200);
    // replay the already-rotated token (as an attacker who stole it would)
    const replay = await request(app).post(api("/auth/refresh")).send({ refreshToken: oldRefresh });
    expect(replay.status).toBe(401);
    // ...which revokes the whole family, including the legitimately rotated token
    const csrf2 = (r1.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_csrf="))!.split(";")[0].split("=")[1];
    const after = await agent.post(api("/auth/refresh")).set("X-CSRF-Token", csrf2);
    expect(after.status).toBe(401);
  });
  it("logout revokes the refresh token", async () => {
    const l = await request(app).post(api("/auth/login")).send({ email: "s1@x.com", password: PASSWORD });
    const refresh = (l.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_refresh="))!.split(";")[0].split("=")[1];
    expect((await request(app).post(api("/auth/logout")).send({ refreshToken: refresh })).status).toBe(200);
    expect((await request(app).post(api("/auth/refresh")).send({ refreshToken: refresh })).status).toBe(401);
  });
  it("disabled accounts cannot log in and existing tokens stop working", async () => {
    await makeUser("STUDENT", "dis@x.com");
    const c = await login("dis@x.com");
    await prisma.user.update({ where: { email: "dis@x.com" }, data: { status: "DISABLED" } });
    expect((await c.get("/auth/me")).status).toBe(401);
    const r = await request(app).post(api("/auth/login")).send({ email: "dis@x.com", password: PASSWORD });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe("ACCOUNT_DISABLED");
  });
});

describe("CSRF (cookie-authenticated requests)", () => {
  it("blocks state-changing cookie requests without the CSRF header, allows with it", async () => {
    const agent = request.agent(app);
    const l = await agent.post(api("/auth/login")).send({ email: "s1@x.com", password: PASSWORD });
    const csrf = (l.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("raah_csrf="))!.split(";")[0].split("=")[1];
    expect((await agent.get(api("/students/me"))).status).toBe(200); // reads are fine with cookies
    const noHeader = await agent.put(api("/students/me")).send({ city: "Pune" });
    expect(noHeader.status).toBe(403);
    expect((await agent.put(api("/students/me")).set("X-CSRF-Token", "wrong").send({ city: "Pune" })).status).toBe(403);
    expect((await agent.put(api("/students/me")).set("X-CSRF-Token", csrf).send({ city: "Pune" })).status).toBe(200);
  });
});

describe("email verification and password reset", () => {
  it("verifies email with the 6-digit code; wrong code fails", async () => {
    const r = await reg("verify@x.com");
    const code = r.body.data.devVerificationCode as string;
    const h = { Authorization: `Bearer ${r.body.data.accessToken}` };
    expect((await request(app).post(api("/auth/verify-email")).set(h).send({ code: code === "000000" ? "111111" : "000000" })).status).toBe(400);
    expect((await request(app).post(api("/auth/verify-email")).set(h).send({ code })).status).toBe(200);
    expect((await request(app).get(api("/auth/me")).set(h)).body.data.emailVerified).toBe(true);
  });
  it("forgot is silent for unknown emails; reset works once, then revokes sessions", async () => {
    const unknown = await request(app).post(api("/auth/forgot")).send({ email: "ghost@x.com" });
    expect(unknown.status).toBe(200);
    expect(unknown.body.data.devResetToken).toBeUndefined();
    const f = await request(app).post(api("/auth/forgot")).send({ email: "s1@x.com" });
    const token = f.body.data.devResetToken as string;
    expect((await request(app).post(api("/auth/reset")).send({ token, password: "NewPassw0rd!" })).status).toBe(200);
    expect((await request(app).post(api("/auth/reset")).send({ token, password: "Another1pass" })).status).toBe(400);
    expect((await request(app).post(api("/auth/login")).send({ email: "s1@x.com", password: PASSWORD })).status).toBe(401);
    expect((await request(app).post(api("/auth/login")).send({ email: "s1@x.com", password: "NewPassw0rd!" })).status).toBe(200);
  });
});
