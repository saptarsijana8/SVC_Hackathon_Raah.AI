// SAMPLE DATA FOR LOCAL DEVELOPMENT ONLY. All people, marks and attendance below are fictional.
// College rows contain real institution names and official websites but deliberately NO cutoffs or fees:
// those must be imported from official sources (POST /api/v1/admin/admission-references/import).
import argon2 from "argon2";
import { prisma } from "../src/db.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed demo accounts in production.");
  process.exit(1);
}
const PASSWORD = process.env.SEED_PASSWORD ?? "Raah@2026dev";
const hash = await argon2.hash(PASSWORD, { type: argon2.argon2id });

const upsertUser = (email: string, name: string, role: "STUDENT" | "TEACHER" | "ADMIN") =>
  prisma.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash: hash, emailVerifiedAt: new Date() } });

const admin = await upsertUser("admin@raah.local", "Rohan Kulkarni (sample)", "ADMIN");
const teacherUser = await upsertUser("teacher@raah.local", "Priya Menon (sample)", "TEACHER");
const teacher = await prisma.teacherProfile.upsert({ where: { userId: teacherUser.id }, update: {}, create: { userId: teacherUser.id, title: "Class Teacher", department: "Science" } });

const students = [
  { email: "aarav@raah.local", name: "Aarav Sharma (sample)", base: [78, 70, 66, 82, 85], drift: [2, 1.5, -1, 1, 3], att: 0.93 },
  { email: "meera@raah.local", name: "Meera Kulkarni (sample)", base: [74, 66, 68, 72, 60], drift: [-2, -2.5, -1.5, 0, -1], att: 0.72 },
  { email: "riya@raah.local", name: "Riya Patel (sample)", base: [88, 90, 86, 91, 93], drift: [0.5, 0.2, 0.4, 0.3, 0.5], att: 0.97 },
];
const subjects = ["Mathematics", "Physics", "Chemistry", "English", "Computer Science"];

for (const s of students) {
  const user = await upsertUser(s.email, s.name, "STUDENT");
  const profile = await prisma.studentProfile.upsert({
    where: { userId: user.id }, update: {},
    create: { userId: user.id, stage: "Class 12", stream: "Science (PCM)", board: "CBSE", section: "12-A", city: "Pune", state: "Maharashtra", interests: ["Technology"], skills: ["Python"], examName: "MHT-CET", preferredCourse: "B.Tech CSE", onboardingDone: true },
  });
  await prisma.teacherStudentAssignment.upsert({ where: { teacherId_studentId: { teacherId: teacher.id, studentId: profile.id } }, update: {}, create: { teacherId: teacher.id, studentId: profile.id } });
  if ((await prisma.assessment.count({ where: { studentId: profile.id } })) === 0) {
    const rows = [];
    for (let t = 0; t < 6; t++) for (let i = 0; i < subjects.length; i++) {
      const pct = Math.max(35, Math.min(98, s.base[i] + s.drift[i] * t + ((t * 7 + i * 3) % 5) - 2));
      rows.push({ studentId: profile.id, teacherId: teacher.id, subject: subjects[i], title: ["Unit 1", "Unit 2", "Midterm", "Unit 3", "Pre-board", "Latest test"][t], type: t === 2 ? "MIDTERM" as const : "UNIT_TEST" as const,
        term: t < 3 ? "Term 1" : "Term 2", marks: Math.round(pct), maxMarks: 100, takenOn: new Date(Date.UTC(2026, 6 + t, 10 + i)) });
    }
    await prisma.assessment.createMany({ data: rows });
    const att = [];
    for (let d = 0; d < 40; d++) att.push({ studentId: profile.id, date: new Date(Date.UTC(2026, 8, 1 + d)), status: ((d * 37) % 100) / 100 < s.att ? "PRESENT" as const : "ABSENT" as const });
    await prisma.attendance.createMany({ data: att, skipDuplicates: true });
  }
}

const colleges: [string, string, string, string, string, string, string][] = [
  ["Pune Institute of Computer Technology (sample)", "Pune", "Maharashtra", "MHT-CET", "https://pict.edu/", "PICT official website (sample)", "B.Tech Computer Engineering"],
  ["VJTI Mumbai (sample)", "Mumbai", "Maharashtra", "MHT-CET", "https://vjti.ac.in/", "VJTI official website (sample)", "B.Tech Computer Engineering"],
  ["College of Engineering Pune (sample)", "Pune", "Maharashtra", "MHT-CET", "https://www.coep.org.in/", "COEP official website (sample)", "B.Tech Computer Engineering"],
  ["Visvesvaraya National Institute of Technology, Nagpur (sample)", "Nagpur", "Maharashtra", "JEE Main", "https://vnit.ac.in/", "VNIT Nagpur official website (sample)", "B.Tech Computer Science and Engineering"],
  ["R V College of Engineering (sample)", "Bengaluru", "Karnataka", "KCET", "https://rvce.edu.in/", "RVCE official website (sample)", "B.E. Computer Science and Engineering"],
  ["National Institute of Technology Karnataka, Surathkal (sample)", "Mangaluru", "Karnataka", "JEE Main", "https://www.nitk.ac.in/", "NITK official website (sample)", "B.Tech Computer Science and Engineering"],
  ["National Institute of Technology Tiruchirappalli (sample)", "Tiruchirappalli", "Tamil Nadu", "JEE Main", "https://www.nitt.edu/", "NIT Trichy official website (sample)", "B.Tech Computer Science and Engineering"],
  ["Delhi Technological University (sample)", "New Delhi", "Delhi", "JEE Main", "https://dtu.ac.in/", "DTU official website (sample)", "B.Tech Computer Science and Engineering"],
];
const SAMPLE_RETRIEVED_ON = new Date("2026-12-01T00:00:00Z");
const SAMPLE_NOTE = "[SAMPLE] Unverified demo entry — no cutoff or fee figures loaded. Import official figures via the admin import endpoint.";

for (const [collegeName, city, state, exam, sourceUrl, sourceName, course] of colleges) {
  await prisma.admissionReference.upsert({
    where: { collegeName_course_exam: { collegeName, course, exam } },
    update: { sourceName, retrievedOn: SAMPLE_RETRIEVED_ON, verified: false, notes: SAMPLE_NOTE },
    create: { collegeName, city, state, exam, course, sourceUrl, sourceName, retrievedOn: SAMPLE_RETRIEVED_ON, verified: false, notes: SAMPLE_NOTE },
  });
}
console.log(`Seeded sample data. Login with e.g. admin@raah.local / teacher@raah.local / aarav@raah.local, password: ${PASSWORD}`);
await prisma.$disconnect();
