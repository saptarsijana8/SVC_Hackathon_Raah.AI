import argon2 from "argon2";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";

export const app = createApp();
export const PASSWORD = "Passw0rd-test";

export async function resetDb() {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename NOT LIKE '\_prisma%'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
}

export async function makeUser(role: "STUDENT" | "TEACHER" | "ADMIN", email: string, extra: { section?: string; verified?: boolean } = {}) {
  const user = await prisma.user.create({ data: { email, name: `${role} ${email.split("@")[0]}`, role, passwordHash: await argon2.hash(PASSWORD, { type: argon2.argon2id, memoryCost: 4096, timeCost: 2 }), emailVerifiedAt: extra.verified === false ? null : new Date() } });
  if (role === "STUDENT") await prisma.studentProfile.create({ data: { userId: user.id, section: extra.section } });
  if (role === "TEACHER") await prisma.teacherProfile.create({ data: { userId: user.id } });
  return user;
}

/** Value of a Set-Cookie cookie on a response (the access token now only ever travels in a cookie). */
export function cookieValue(res: { headers: Record<string, any> }, name: string): string | undefined {
  const list = (res.headers["set-cookie"] ?? []) as string[];
  return list.find((c) => c.startsWith(`${name}=`))?.split(";")[0].slice(name.length + 1);
}
/** Authorization header built from the access cookie of a login/register response (test-only bearer path). */
export const bearerFrom = (res: { headers: Record<string, any> }) => ({ Authorization: `Bearer ${cookieValue(res, "raah_access")}` });

/** Log in and return a bearer-token client (API-style auth, enabled by ALLOW_BEARER_AUTH in the test config). */
export async function login(email: string) {
  const r = await request(app).post("/api/v1/auth/login").send({ email, password: PASSWORD });
  if (r.status !== 200) throw new Error(`login failed ${r.status} ${JSON.stringify(r.body)}`);
  const token = cookieValue(r, "raah_access") as string;
  const h = { Authorization: `Bearer ${token}` };
  return {
    token, user: r.body.data.user,
    get: (url: string) => request(app).get(`/api/v1${url}`).set(h),
    post: (url: string) => request(app).post(`/api/v1${url}`).set(h),
    put: (url: string) => request(app).put(`/api/v1${url}`).set(h),
    patch: (url: string) => request(app).patch(`/api/v1${url}`).set(h),
    del: (url: string) => request(app).delete(`/api/v1${url}`).set(h),
  };
}
export type Client = Awaited<ReturnType<typeof login>>;

/** Minimal valid text PDF (no external libs). */
export function makePdf(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const content = `BT /F1 11 Tf 40 780 Td 14 TL\n${lines.map((l) => `(${esc(l)}) Tj T*`).join("\n")}\nET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n"; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}
export const RESUME_LINES = ["Education", "CBSE Class 12 Science PCM 82 percent", "Skills", "Python SQL Git HTML CSS", "Projects",
  "- Built a Python weather dashboard using a public API for 12 cities", "- Developed a marks calculator used by 30 classmates", "- Created a college shortlist tool with SQL storage",
  "Certifications", "Python course certificate", "contact aarav@example.com"];
