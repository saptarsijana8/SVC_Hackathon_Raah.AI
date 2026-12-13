import { prisma } from "../db.js";

export const pct = (marks: number, max: number) => (max > 0 ? Math.round((marks / max) * 1000) / 10 : 0);

export interface SubjectSummary { subject: string; average: number; latest: number; change: number | null; count: number }

export function summariseSubjects(rows: { subject: string; marks: number; maxMarks: number; takenOn: Date }[]): SubjectSummary[] {
  const by = new Map<string, { p: number; t: number }[]>();
  for (const r of rows) {
    const list = by.get(r.subject) ?? [];
    list.push({ p: pct(r.marks, r.maxMarks), t: r.takenOn.getTime() });
    by.set(r.subject, list);
  }
  return [...by.entries()].map(([subject, list]) => {
    list.sort((a, b) => a.t - b.t);
    const average = Math.round((list.reduce((s, x) => s + x.p, 0) / list.length) * 10) / 10;
    const latest = list[list.length - 1].p;
    const change = list.length > 1 ? Math.round((latest - list[0].p) * 10) / 10 : null;
    return { subject, average, latest, change, count: list.length };
  }).sort((a, b) => a.subject.localeCompare(b.subject));
}

export function attendanceSummary(rows: { date: Date; status: string }[]) {
  const total = rows.length;
  const present = rows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const percent = total ? Math.round((present / total) * 1000) / 10 : null;
  // Recent 4 weeks vs the period before it, used for the "attendance dipped" signal.
  const sorted = [...rows].sort((a, b) => a.date.getTime() - b.date.getTime());
  const cut = sorted.length > 20 ? sorted.length - 20 : 0;
  const recent = sorted.slice(cut), earlier = sorted.slice(0, cut);
  const rate = (xs: typeof rows) => (xs.length ? (xs.filter((r) => r.status !== "ABSENT").length / xs.length) * 100 : null);
  const rr = rate(recent), er = rate(earlier);
  const dip = rr !== null && er !== null ? Math.round((er - rr) * 10) / 10 : null;
  return { total, percent, recentDip: dip };
}

export type SupportSignal = "Strong" | "Steady" | "Needs a check-in" | "Worth reviewing" | "Not enough data";
export function supportSignal(avg: number | null, attendance: number | null, dip: number | null): SupportSignal {
  if (avg === null && attendance === null) return "Not enough data";
  if ((dip !== null && dip >= 8) || (attendance !== null && attendance < 75)) return "Needs a check-in";
  if (avg !== null && avg < 60) return "Worth reviewing";
  if (avg !== null && avg >= 85) return "Strong";
  return "Steady";
}

/** Everything the AI service needs for a performance estimate, and nothing else (no name, email or id). */
export async function performancePayload(studentId: string) {
  const [assessments, attendance] = await Promise.all([
    prisma.assessment.findMany({ where: { studentId }, orderBy: { takenOn: "asc" } }),
    prisma.attendance.findMany({ where: { studentId } }),
  ]);
  return {
    assessments: assessments.map((a) => ({ subject: a.subject, percent: pct(a.marks, a.maxMarks), date: a.takenOn.toISOString().slice(0, 10) })),
    attendance_percent: attendanceSummary(attendance).percent,
  };
}
