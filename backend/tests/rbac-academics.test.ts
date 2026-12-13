import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app, login, makeUser, resetDb, type Client } from "./helpers.js";

let student: Client, other: Client, teacher: Client, teacher2: Client, admin: Client;
let studentProfileId: string, otherProfileId: string;

beforeAll(async () => {
  await resetDb();
  const su = await makeUser("STUDENT", "stu@x.com", { section: "12-A" });
  const ou = await makeUser("STUDENT", "other@x.com", { section: "12-B" });
  const tu = await makeUser("TEACHER", "t1@x.com");
  await makeUser("TEACHER", "t2@x.com");
  await makeUser("ADMIN", "admin@x.com");
  [student, other, teacher, teacher2, admin] = await Promise.all(["stu@x.com", "other@x.com", "t1@x.com", "t2@x.com", "admin@x.com"].map(login));
  studentProfileId = (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: su.id } })).id;
  otherProfileId = (await prisma.studentProfile.findUniqueOrThrow({ where: { userId: ou.id } })).id;
  const tp = await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: tu.id } });
  await prisma.teacherStudentAssignment.create({ data: { teacherId: tp.id, studentId: studentProfileId } });
});

describe("role-based access control", () => {
  it("unauthenticated requests are 401 on every protected area", async () => {
    for (const p of ["/students/me", "/teachers/me/students", "/admin/users", "/admissions/references", "/resumes/history", "/performance/overview", "/interviews/history", "/learning-paths", "/careers/recommendations"]) {
      expect((await request(app).get(`/api/v1${p}`)).status, p).toBe(401);
    }
  });
  it("students cannot reach teacher or admin APIs", async () => {
    expect((await student.get("/teachers/me/students")).status).toBe(403);
    expect((await student.get("/admin/users")).status).toBe(403);
    expect((await student.post(`/teachers/students/${studentProfileId}/assessments`).send({})).status).toBe(403);
    expect((await student.put(`/admin/users/${student.user.id}/role`).send({ role: "ADMIN" })).status).toBe(403);
  });
  it("teachers cannot reach admin APIs or student-only modules", async () => {
    expect((await teacher.get("/admin/users")).status).toBe(403);
    expect((await teacher.get("/students/me")).status).toBe(403);
    expect((await teacher.post("/interviews/start").send({})).status).toBe(403);
  });
  it("admins cannot use student-only modules either", async () => {
    expect((await admin.get("/students/me")).status).toBe(403);
  });
});

describe("teacher-controlled academic records", () => {
  const a = { subject: "Mathematics", title: "Unit 1", marks: 42, maxMarks: 50, takenOn: "2026-08-10" };
  let assessmentId: string;

  it("assigned teacher can add, update and delete assessments", async () => {
    const c = await teacher.post(`/teachers/students/${studentProfileId}/assessments`).send(a);
    expect(c.status).toBe(201);
    assessmentId = c.body.data.id;
    const u = await teacher.put(`/teachers/students/${studentProfileId}/assessments/${assessmentId}`).send({ marks: 45 });
    expect(u.body.data.marks).toBe(45);
    const bad = await teacher.put(`/teachers/students/${studentProfileId}/assessments/${assessmentId}`).send({ marks: 99 });
    expect(bad.status).toBe(400);
  });
  it("validates marks, dates and required fields", async () => {
    expect((await teacher.post(`/teachers/students/${studentProfileId}/assessments`).send({ ...a, marks: 60 })).status).toBe(400);
    expect((await teacher.post(`/teachers/students/${studentProfileId}/assessments`).send({ ...a, marks: -1 })).status).toBe(400);
    expect((await teacher.post(`/teachers/students/${studentProfileId}/assessments`).send({ ...a, takenOn: "2999-01-01" })).status).toBe(400);
    expect((await teacher.post(`/teachers/students/${studentProfileId}/assessments`).send({ subject: "x" })).status).toBe(400);
  });
  it("a teacher cannot touch students who are not assigned to them (404, no existence leak)", async () => {
    expect((await teacher.get(`/teachers/students/${otherProfileId}`)).status).toBe(404);
    expect((await teacher.post(`/teachers/students/${otherProfileId}/assessments`).send(a)).status).toBe(404);
    expect((await teacher2.get(`/teachers/students/${studentProfileId}`)).status).toBe(404);
    expect((await teacher2.put(`/teachers/students/${studentProfileId}/assessments/${assessmentId}`).send({ marks: 1 })).status).toBe(404);
    expect((await teacher2.del(`/teachers/students/${studentProfileId}/assessments/${assessmentId}`)).status).toBe(404);
    expect((await teacher2.get("/teachers/me/students")).body.data.students).toHaveLength(0);
  });
  it("student sees updated marks (read-only) and cannot write them", async () => {
    const r = await student.get("/students/academics");
    expect(r.status).toBe(200);
    expect(r.body.data.assessments[0]).toMatchObject({ subject: "Mathematics", marks: 45 });
    expect((await student.post("/students/academics").send(a)).status).toBe(404);
    expect((await student.put("/students/me").send({ marks: 100, assessments: [a] })).status).toBe(200); // unknown keys are ignored by the schema
    expect(await prisma.assessment.count({ where: { studentId: studentProfileId } })).toBe(1);
  });
  it("attendance upserts per day and feeds the summary", async () => {
    const entries = [{ date: "2026-09-01", status: "PRESENT" }, { date: "2026-09-02", status: "ABSENT" }, { date: "2026-09-03", status: "LATE" }];
    expect((await teacher.post(`/teachers/students/${studentProfileId}/attendance`).send({ entries })).status).toBe(200);
    expect((await teacher.post(`/teachers/students/${studentProfileId}/attendance`).send({ entries: [{ date: "2026-09-02", status: "PRESENT" }] })).status).toBe(200);
    expect(await prisma.attendance.count({ where: { studentId: studentProfileId } })).toBe(3);
    const s = await student.get("/students/academics");
    expect(s.body.data.attendance.percent).toBe(100);
  });
  it("feedback is private until the teacher makes it visible", async () => {
    await teacher.post(`/teachers/students/${studentProfileId}/feedback`).send({ body: "Private note", visibleToStudent: false });
    await teacher.post(`/teachers/students/${studentProfileId}/feedback`).send({ body: "Great progress in Maths", visibleToStudent: true });
    const fb = (await student.get("/students/academics")).body.data.feedback;
    expect(fb.map((f: any) => f.body)).toEqual(["Great progress in Maths"]);
  });
  it("CSV-style import validates every row against the teacher's roster", async () => {
    const rows = [
      { studentEmail: "stu@x.com", subject: "Physics", marks: 40, maxMarks: 50, takenOn: "2026-08-15" },
      { studentEmail: "other@x.com", subject: "Physics", marks: 40, maxMarks: 50, takenOn: "2026-08-15" },
      { studentEmail: "stu@x.com", subject: "Physics", marks: 104, maxMarks: 100, takenOn: "2026-08-15" },
    ];
    const dry = await teacher.post("/teachers/assessments/import").send({ rows, dryRun: true });
    expect(dry.body.data.validRows).toBe(1);
    expect(dry.body.data.errors.map((e: any) => e.row)).toEqual([2, 3]);
    expect((await teacher.post("/teachers/assessments/import").send({ rows, dryRun: false })).status).toBe(400);
    const ok = await teacher.post("/teachers/assessments/import").send({ rows: [rows[0]], dryRun: false });
    expect(ok.body.data.imported).toBe(1);
  });
  it("teacher roster and overview report real numbers", async () => {
    const o = (await teacher.get("/teachers/overview")).body.data;
    expect(o.totals.students).toBe(1);
    expect(o.students[0]).toMatchObject({ name: expect.any(String), attendance: 100 });
  });
});

describe("performance estimate with real data", () => {
  it("returns insufficient_data until enough history exists, then a real evaluated estimate", async () => {
    const first = await student.get("/performance/overview");
    expect(first.body.data.prediction.status).toBe("insufficient_data");
    const rows = [];
    for (let i = 0; i < 5; i++) for (const [s, base] of [["Mathematics", 60], ["Physics", 70], ["Chemistry", 80]] as const) {
      rows.push({ studentId: studentProfileId, subject: s, title: `T${i}`, marks: base + i * 3, maxMarks: 100, takenOn: new Date(Date.UTC(2026, 0, 5 + i * 14 + rows.length % 3)) });
    }
    await prisma.assessment.createMany({ data: rows });
    const r = await student.post("/performance/predict");
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe("ok");
    expect(r.body.data.evaluation.test_points).toBeGreaterThan(0);
    expect(r.body.data.estimate.low).toBeLessThanOrEqual(r.body.data.estimate.high);
    const recs = await student.get("/performance/recommendations");
    expect(recs.body.data.recommendations.length).toBeGreaterThan(0);
    const tprog = await teacher.get(`/teachers/students/${studentProfileId}/progress`);
    expect(tprog.body.data.prediction.status).toBe("ok");
  });
});

describe("admin", () => {
  it("creates teacher accounts, assigns students, changes roles and audits everything", async () => {
    const c = await admin.post("/admin/users").send({ name: "New Teacher", email: "nt@x.com", password: "Passw0rd-test", role: "TEACHER" });
    expect(c.status).toBe(201);
    expect(await prisma.teacherProfile.count({ where: { userId: c.body.data.id } })).toBe(1);
    expect((await admin.post("/admin/users").send({ name: "Dup", email: "nt@x.com", password: "Passw0rd-test", role: "TEACHER" })).status).toBe(409);
    const stu = await prisma.user.findUniqueOrThrow({ where: { email: "other@x.com" } });
    expect((await admin.post("/admin/assignments").send({ teacherUserId: c.body.data.id, studentUserId: stu.id })).status).toBe(201);
    const logs = (await admin.get("/admin/audit-logs")).body.data.logs.map((l: any) => l.action);
    expect(logs).toEqual(expect.arrayContaining(["admin.create_user", "admin.assign_student"]));
  });
  it("lists/filters users, supports pagination", async () => {
    const r = await admin.get("/admin/users?role=TEACHER&pageSize=2");
    expect(r.body.data.users.every((u: any) => u.role === "TEACHER")).toBe(true);
    expect(r.body.data.users.length).toBeLessThanOrEqual(2);
    expect((await admin.get("/admin/users?search=stu@x")).body.data.total).toBe(1);
  });
  it("disabling revokes access immediately; reactivating restores it", async () => {
    const stu = await prisma.user.findUniqueOrThrow({ where: { email: "other@x.com" } });
    expect((await admin.patch(`/admin/users/${stu.id}/status`).send({ status: "DISABLED" })).status).toBe(200);
    expect((await other.get("/students/me")).status).toBe(401);
    expect((await admin.patch(`/admin/users/${stu.id}/status`).send({ status: "ACTIVE" })).status).toBe(200);
    expect((await login("other@x.com").then((c) => c.get("/students/me"))).status).toBe(200);
  });
  it("protects against self-demotion and removing the last admin; role change takes effect server-side", async () => {
    expect((await admin.put(`/admin/users/${admin.user.id}/role`).send({ role: "STUDENT" })).status).toBe(400);
    expect((await admin.patch(`/admin/users/${admin.user.id}/status`).send({ status: "DISABLED" })).status).toBe(400);
    const t2 = await prisma.user.findUniqueOrThrow({ where: { email: "t2@x.com" } });
    expect((await admin.put(`/admin/users/${t2.id}/role`).send({ role: "ADMIN" })).status).toBe(200);
    const asNewAdmin = await login("t2@x.com");
    expect((await asNewAdmin.get("/admin/dashboard")).status).toBe(200);
    expect((await admin.put(`/admin/users/${t2.id}/role`).send({ role: "STUDENT" })).status).toBe(200);
    expect((await asNewAdmin.get("/admin/dashboard")).status).toBe(403);
  });
  it("dashboard reports platform stats and AI service health", async () => {
    const d = (await admin.get("/admin/dashboard")).body.data;
    expect(d.users.byRole.STUDENT).toBeGreaterThanOrEqual(2);
    expect(d.aiService.status).toBe("ok");
  });
});
