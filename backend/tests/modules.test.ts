import fs from "node:fs";
import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/db.js";
import { ai } from "../src/services/aiClient.js";
import { AppError } from "../src/utils/errors.js";
import { PASSWORD, RESUME_LINES, app, login, makeUser, makePdf, resetDb, type Client } from "./helpers.js";

let student: Client, other: Client, admin: Client;

beforeAll(async () => {
  await resetDb();
  await makeUser("STUDENT", "s@x.com"); await makeUser("STUDENT", "o@x.com"); await makeUser("ADMIN", "a@x.com");
  [student, other, admin] = await Promise.all(["s@x.com", "o@x.com", "a@x.com"].map(login));
});

describe("student profile and dashboard", () => {
  it("updates the profile with validation and computes completeness", async () => {
    const r = await student.put("/students/me").send({ name: "Aarav Sharma", stage: "Class 12", stream: "Science (PCM)", board: "CBSE", city: "Pune", state: "Maharashtra", interests: ["technology", "data"], skills: ["python"], goals: ["Data Analyst"], examName: "JEE Main", examScore: 94.2, preferredCourse: "B.Tech CSE", experienceLevel: "Beginner", onboardingDone: true });
    expect(r.status).toBe(200);
    expect(r.body.data.completeness).toBeGreaterThanOrEqual(90);
    expect((await student.put("/students/me").send({ examScore: -5 })).status).toBe(400);
    expect((await student.put("/students/me").send({ interests: Array(40).fill("x") })).status).toBe(400);
    expect((await student.get("/auth/me")).body.data.onboardingDone).toBe(true);
  });
  it("dashboard suggests next actions from real gaps", async () => {
    const d = (await student.get("/students/dashboard")).body.data;
    expect(d.greetingName).toBe("Aarav");
    expect(d.actions.map((a: any) => a.key)).toEqual(expect.arrayContaining(["resume", "learning"]));
    expect(d.learning).toBeNull();
  });
});

describe("admission assistant", () => {
  const ref = (o: object) => ({ collegeName: "Test College", city: "Pune", state: "Maharashtra", course: "B.Tech CSE", exam: "JEE Main", closingPercentile: 90, closingYear: 2025, annualFeeInr: 250000, sourceName: "Official brochure", sourceUrl: "https://example.edu/brochure", verified: true, ...o });
  it("only admins can import reference data; import is idempotent and validated", async () => {
    expect((await student.post("/admin/admission-references/import").send({ rows: [ref({})] })).status).toBe(403);
    expect((await admin.post("/admin/admission-references/import").send({ rows: [ref({ sourceUrl: "javascript:alert(1)" })] })).status).toBe(400);
    const rows = [ref({}), ref({ collegeName: "No Cutoff College", closingPercentile: null, closingYear: null, verified: false }), ref({ collegeName: "Stretch College", closingPercentile: 99.5 })];
    expect((await admin.post("/admin/admission-references/import").send({ rows })).body.data).toEqual({ created: 3, updated: 0 });
    expect((await admin.post("/admin/admission-references/import").send({ rows })).body.data).toEqual({ created: 0, updated: 3 });
  });
  it("recommends with honest statuses and source attribution", async () => {
    const r = await student.post("/admissions/recommend").send({});
    expect(r.status).toBe(200);
    const by = Object.fromEntries(r.body.data.matches.map((m: any) => [m.college_name, m]));
    expect(by["Test College"].status).toBe("ELIGIBLE");
    expect(by["Stretch College"].status).toBe("NOT_ESTABLISHED");
    expect(by["No Cutoff College"]).toMatchObject({ status: "NOT_ESTABLISHED", fit_estimate: null });
    expect(by["Test College"].source.url).toBe("https://example.edu/brochure");
    expect(r.body.data.disclaimer).toBeTruthy();
  });
  it("shortlists toggle and appear on the dashboard", async () => {
    const ref = await prisma.admissionReference.findFirstOrThrow({ where: { collegeName: "Test College" } });
    expect((await student.post(`/admissions/shortlist/${ref.id}`)).body.data.shortlisted).toBe(true);
    expect((await student.get("/students/dashboard")).body.data.shortlist).toHaveLength(1);
    expect((await student.post(`/admissions/shortlist/${ref.id}`)).body.data.shortlisted).toBe(false);
  });
  it("chat answers from reference data, stores history, and supports follow-ups", async () => {
    const a = await student.post("/admissions/chat").send({ message: "Tell me about Test College" });
    expect(a.status).toBe(200);
    expect(a.body.data.answer).toContain("Test College");
    expect(a.body.data.sources[0].url).toBe("https://example.edu/brochure");
    expect(a.body.data.llmUsed).toBe(false);
    const b = await student.post("/admissions/chat").send({ conversationId: a.body.data.conversationId, message: "And what about its fees?" });
    expect(b.status).toBe(200);
    const convo = await student.get(`/admissions/conversations/${a.body.data.conversationId}`);
    expect(convo.body.data.messages).toHaveLength(4);
    expect((await other.get(`/admissions/conversations/${a.body.data.conversationId}`)).status).toBe(404);
  });
  it("refuses to guess when nothing matches", async () => {
    const r = await student.post("/admissions/chat").send({ message: "Cutoff for Zzyzx Quantum Institute" });
    expect(r.body.data.answer).toMatch(/won't guess|Pune|Test College/);
  });
});

describe("resume analyzer", () => {
  let resumeId: string;
  const upload = (c: Client, buf: Buffer, name: string, type: string) => request(app).post("/api/v1/resumes/upload").set("Authorization", `Bearer ${c.token}`).attach("file", buf, { filename: name, contentType: type });

  it("accepts a valid PDF and stores it outside any public dir with a safe name", async () => {
    const r = await upload(student, makePdf(RESUME_LINES), "../../evil name.pdf", "application/pdf");
    expect(r.status).toBe(201);
    resumeId = r.body.data.id;
    const row = await prisma.resume.findUniqueOrThrow({ where: { id: resumeId } });
    expect(row.storedName).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(row.originalName).not.toContain("/");
    expect(fs.existsSync(`./storage/test-uploads/${row.storedName}`)).toBe(true);
  });
  it("rejects wrong types, spoofed content, oversize and empty uploads", async () => {
    expect((await upload(student, Buffer.from("plain text ".repeat(50)), "a.txt", "text/plain")).status).toBe(400);
    expect((await upload(student, Buffer.from("MZ not a pdf ".repeat(50)), "a.pdf", "application/pdf")).body.error.code).toBe("CORRUPT_FILE");
    expect((await upload(student, Buffer.alloc(2 * 1024 * 1024, 0x25), "big.pdf", "application/pdf")).status).toBe(413);
    expect((await request(app).post("/api/v1/resumes/upload").set("Authorization", `Bearer ${student.token}`)).body.error.code).toBe("NO_FILE");
    expect((await upload(student, Buffer.from("%PDF-1.4"), "tiny.pdf", "application/pdf")).status).toBe(400);
  });
  it("analyses the resume through the real AI service and persists the result", async () => {
    const r = await student.post(`/resumes/${resumeId}/analyze`).send({ targetRole: "Software Intern" });
    expect(r.status).toBe(201);
    expect(r.body.data.overall_score).toBeGreaterThan(0);
    expect(r.body.data.section_scores.map((s: any) => s.name)).toEqual(["Relevance", "Impact", "Clarity", "Structure"]);
    expect(r.body.data.llm.used).toBe(false);
    const hist = (await student.get("/resumes/history")).body.data;
    expect(hist).toHaveLength(1);
    expect(hist[0]).toMatchObject({ fileName: "_.._evil name.pdf".includes("evil") ? expect.any(String) : "", score: r.body.data.overall_score });
    const detail = await student.get(`/resumes/${resumeId}`);
    expect(detail.body.data.latestAnalysis.overall_score).toBe(r.body.data.overall_score);
  });
  it("a corrupt-but-correctly-labelled file gives a friendly 400, not a crash", async () => {
    const r = await upload(student, Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(400, 65)]), "broken.pdf", "application/pdf");
    const an = await student.post(`/resumes/${r.body.data.id}/analyze`).send({});
    expect(an.status).toBe(400);
    expect(an.body.error.message).toMatch(/couldn't read|valid PDF/);
  });
  it("enforces ownership: other students and teachers cannot read, analyse or delete it; admins can read", async () => {
    expect((await other.get(`/resumes/${resumeId}`)).status).toBe(404);
    expect((await other.get(`/resumes/${resumeId}/file`)).status).toBe(404);
    expect((await other.post(`/resumes/${resumeId}/analyze`).send({})).status).toBe(404);
    expect((await other.del(`/resumes/${resumeId}`)).status).toBe(404);
    expect((await admin.get(`/resumes/${resumeId}`)).status).toBe(200);
    const f = await student.get(`/resumes/${resumeId}/file`);
    expect(f.status).toBe(200);
    expect(f.headers["content-disposition"]).toContain("attachment");
  });
  it("deletes the file and hides the record", async () => {
    const row = await prisma.resume.findUniqueOrThrow({ where: { id: resumeId } });
    expect((await student.del(`/resumes/${resumeId}`)).status).toBe(200);
    expect(fs.existsSync(`./storage/test-uploads/${row.storedName}`)).toBe(false);
    expect((await student.get(`/resumes/${resumeId}`)).status).toBe(404);
    expect((await student.get("/resumes/history")).body.data).toHaveLength(0);
  });
});

describe("career engine", () => {
  it("serves the assessment, produces explainable matches and stores them", async () => {
    const q = (await student.get("/careers/assessment")).body.data;
    expect(q.length).toBeGreaterThan(3);
    const answers = { satisfying_work: ["tech_problem", "design_ux"], work_style: ["Collaborative"] };
    const r = await student.post("/careers/recommend").send({ answers });
    expect(r.status).toBe(201);
    expect(r.body.data.recommendations[0].reasons.length).toBeGreaterThan(0);
    expect(r.body.data.recommendations[0].confidence_note).toMatch(/not a prediction/);
    const latest = (await student.get("/careers/recommendations")).body.data.latest;
    expect(latest.recommendations.length).toBeGreaterThan(0);
    expect((await student.get("/careers/preferences")).body.data.workStyle).toBe("Collaborative");
    expect((await student.put("/careers/preferences").send({ interests: ["data"], workStyle: "Independent" })).status).toBe(200);
  });
  it("respects the cross-module consent switch", async () => {
    const spy = vi.spyOn(ai, "careerRecommend");
    await student.put("/students/me").send({ consentCrossModule: false });
    await student.post("/careers/recommend").send({});
    expect(spy.mock.calls.at(-1)![0]).toMatchObject({ skills: [] });
    await student.put("/students/me").send({ consentCrossModule: true });
    spy.mockRestore();
  });
});

describe("learning paths", () => {
  let pathId: string, moduleIds: string[];
  it("generates a roadmap, persists modules and skips skills the student has", async () => {
    const r = await student.post("/learning-paths/generate").send({ careerGoal: "Data Analyst", weeklyHours: 5, currentSkills: ["python", "programming"] });
    expect(r.status).toBe(201);
    pathId = r.body.data.id; moduleIds = r.body.data.modules.map((m: any) => m.id);
    expect(r.body.data.modules[0].title).not.toBe("Python foundations");
    expect(r.body.data.modules.every((m: any) => m.resources.every((x: any) => x.url.startsWith("https://")))).toBe(true);
    expect(r.body.data.progress).toMatchObject({ completed: 0, percent: 0 });
  });
  it("rejects unknown goals instead of inventing a roadmap", async () => {
    const r = await student.post("/learning-paths/generate").send({ careerGoal: "Astronaut" });
    expect(r.status).toBe(400);
    expect(r.body.error.message).toMatch(/Available goals/);
  });
  it("tracks progress, adjusts the pace and isolates paths per user", async () => {
    const p = await student.patch(`/learning-paths/${pathId}/progress`).send({ moduleId: moduleIds[0], completed: true });
    expect(p.body.data.progress.completed).toBe(1);
    expect(p.body.data.progress.percent).toBeGreaterThan(0);
    const before = p.body.data.progress.estimatedWeeksLeft;
    const adj = await student.patch(`/learning-paths/${pathId}`).send({ weeklyHours: 20 });
    expect(adj.body.data.progress.estimatedWeeksLeft).toBeLessThan(before);
    expect((await student.patch(`/learning-paths/${pathId}/progress`).send({ moduleId: "00000000-0000-4000-8000-000000000000", completed: true })).status).toBe(404);
    expect((await other.get(`/learning-paths/${pathId}`)).status).toBe(404);
    expect((await other.patch(`/learning-paths/${pathId}/progress`).send({ moduleId: moduleIds[1], completed: true })).status).toBe(404);
    expect((await student.get("/students/dashboard")).body.data.learning).toMatchObject({ completed: 1 });
    expect((await student.get("/learning-paths/goals")).body.data.goals.length).toBeGreaterThan(2);
  });
});

describe("interview practice", () => {
  it("runs a full session one question at a time and records rubric feedback", async () => {
    const s = await student.post("/interviews/start").send({ kind: "Behavioural", targetRole: "Software Engineering Intern", difficulty: "Warm-up", questionCount: 3 });
    expect(s.status).toBe(201);
    expect(s.body.data.currentQuestion.text).toBeTruthy();
    expect(JSON.stringify(s.body.data)).not.toMatch(/keyConcepts|key_concepts/);
    const id = s.body.data.id;
    let q = s.body.data.currentQuestion;
    const answers = ["During our hackathon my team had to build a dashboard. I wrote the validation step in Python because the data was messy, and as a result the demo had no failures. I learned to test early.", "I made a mistake once in a project, so I fixed it by asking for help and I learned to plan better next time.", ""];
    for (let i = 0; i < 3; i++) {
      const skip = i === 2;
      const a = await student.post(`/interviews/${id}/answer`).send({ questionId: q.id, answer: answers[i], skip });
      expect(a.status, JSON.stringify(a.body)).toBe(200);
      if (!skip) { expect(a.body.data.evaluation.criteria).toHaveLength(4); expect(a.body.data.evaluation.criteria[0].basis).toBeTruthy(); }
      q = a.body.data.nextQuestion;
    }
    expect(q).toBeNull();
    const c = await student.post(`/interviews/${id}/complete`);
    expect(c.body.data.overallScore).toBeGreaterThan(0);
    expect(c.body.data.summary).toMatchObject({ answered: 2, skipped: 1, total: 3 });
    const hist = (await student.get("/interviews/history")).body.data;
    expect(hist.sessions[0]).toMatchObject({ status: "COMPLETED", overallScore: c.body.data.overallScore });
    expect(hist.trend).toHaveLength(1);
  });
  it("blocks double answers, empty answers, foreign sessions and answering after completion", async () => {
    const s = (await student.post("/interviews/start").send({ kind: "Technical internship", targetRole: "Intern", questionCount: 3 })).body.data;
    const ok = await student.post(`/interviews/${s.id}/answer`).send({ questionId: s.currentQuestion.id, answer: "A list is ordered and indexed, while a dictionary maps keys to values, for example a student id to a name." });
    expect(ok.status).toBe(200);
    expect((await student.post(`/interviews/${s.id}/answer`).send({ questionId: s.currentQuestion.id, answer: "Again and again and again" })).status).toBe(409);
    expect((await student.post(`/interviews/${s.id}/answer`).send({ questionId: ok.body.data.nextQuestion.id, answer: "hi" })).status).toBe(400);
    expect((await other.post(`/interviews/${s.id}/answer`).send({ questionId: ok.body.data.nextQuestion.id, answer: "A long enough answer here." })).status).toBe(404);
    expect((await other.get(`/interviews/${s.id}`)).status).toBe(404);
    await student.post(`/interviews/${s.id}/complete`);
    expect((await student.post(`/interviews/${s.id}/answer`).send({ questionId: ok.body.data.nextQuestion.id, answer: "Too late to answer this one." })).status).toBe(409);
  });
  it("cannot complete a session with no answers", async () => {
    const s = (await student.post("/interviews/start").send({ kind: "College admission", targetRole: "B.Tech applicant", questionCount: 3 })).body.data;
    expect((await student.post(`/interviews/${s.id}/complete`)).body.error.code).toBe("NO_ANSWERS");
  });
});

describe("AI outage behaviour", () => {
  it("returns 503 AI_UNAVAILABLE (never fake results) and keeps non-AI features working", async () => {
    const spy = vi.spyOn(ai, "careerRecommend").mockRejectedValue(new AppError(503, "AI_UNAVAILABLE", "The AI service is temporarily unavailable. Your saved work is safe."));
    const r = await student.post("/careers/recommend").send({});
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe("AI_UNAVAILABLE");
    expect((await student.get("/students/me")).status).toBe(200);
    spy.mockRestore();
  });
  it("real network failure is mapped to AI_UNAVAILABLE", async () => {
    const orig = global.fetch;
    global.fetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED")) as any;
    const r = await student.post("/learning-paths/generate").send({ careerGoal: "Data Analyst" });
    global.fetch = orig;
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe("AI_UNAVAILABLE");
  });
  it("AI status endpoint reflects availability", async () => {
    expect((await student.get("/ai/status")).body.data.available).toBe(true);
  });
});

describe("feedback, export and account deletion", () => {
  it("records helpful/not-helpful feedback", async () => {
    expect((await student.post("/feedback").send({ module: "careers", helpful: true })).status).toBe(201);
    expect((await student.post("/feedback").send({ module: "x", helpful: "yes" })).status).toBe(400);
  });
  it("exports the student's data and deletes the account with explicit confirmation", async () => {
    const ex = (await other.get("/students/me/export")).body.data;
    expect(ex.profile).toBeTruthy();
    expect((await other.del("/students/me").send({ confirm: "nope" })).status).toBe(400);
    const up = await request(app).post("/api/v1/resumes/upload").set("Authorization", `Bearer ${other.token}`).attach("file", makePdf(RESUME_LINES), { filename: "r.pdf", contentType: "application/pdf" });
    const stored = (await prisma.resume.findUniqueOrThrow({ where: { id: up.body.data.id } })).storedName;
    // L-4: the confirmation word alone, or a wrong password, must not delete anything.
    expect((await other.del("/students/me").send({ confirm: "DELETE" })).status).toBe(400);
    const wrong = await other.del("/students/me").send({ confirm: "DELETE", password: "not-my-password-1" });
    expect(wrong.status).toBe(403); expect(wrong.body.error.code).toBe("PASSWORD_INCORRECT");
    expect(await prisma.user.count({ where: { email: "o@x.com" } })).toBe(1);
    expect(fs.existsSync(`./storage/test-uploads/${stored}`)).toBe(true);
    expect((await other.del("/students/me").send({ confirm: "DELETE", password: PASSWORD })).status).toBe(200);
    expect(await prisma.user.count({ where: { email: "o@x.com" } })).toBe(0);
    expect(fs.existsSync(`./storage/test-uploads/${stored}`)).toBe(false);
    expect((await other.get("/students/me")).status).toBe(401);
  });
});

describe("course matching", () => {
  it("maps 'B.Tech CSE' to computer science/engineering entries", async () => {
    const { courseTerms } = await import("../src/utils/courses.js");
    expect(courseTerms("B.Tech CSE")).toEqual(expect.arrayContaining(["computer science", "computer engineering"]));
    expect(courseTerms("B.Tech Mechanical")).toEqual(["mechanical"]);
  });
});
