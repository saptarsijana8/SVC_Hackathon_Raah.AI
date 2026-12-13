import { z } from "zod";

const password = z.string().min(8, "Use at least 8 characters").max(128).regex(/\d/, "Include at least one number");
const email = z.string().trim().toLowerCase().email().max(254);
const tags = z.array(z.string().trim().min(1).max(60)).max(30);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password,
  acceptTerms: z.literal(true, { error: "You must accept the Terms and Privacy Policy" }),
});
export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const verifyEmailSchema = z.object({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code") });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(10).max(200), password });

export const studentProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  stage: z.string().trim().max(60),
  stream: z.string().trim().max(60),
  board: z.string().trim().max(60),
  city: z.string().trim().max(80),
  state: z.string().trim().max(80),
  interests: tags,
  skills: tags,
  goals: tags,
  examName: z.string().trim().max(60).nullable(),
  examScore: z.number().min(0).max(100000).nullable(),
  preferredCourse: z.string().trim().max(100).nullable(),
  budgetMaxInr: z.number().int().min(0).max(100_000_000).nullable(),
  category: z.string().trim().max(40).nullable(),
  experienceLevel: z.string().trim().max(40),
  timeline: z.string().trim().max(40),
  consentCrossModule: z.boolean(),
  consentPersonalise: z.boolean(),
  consentEmailUpdates: z.boolean(),
  onboardingDone: z.boolean(),
}).partial();

export const deleteAccountSchema = z.object({ confirm: z.literal("DELETE"), password: z.string().min(1).max(128) });

const assessmentBase = z.object({
  subject: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(120),
  type: z.enum(["UNIT_TEST", "MIDTERM", "PRE_BOARD", "FINAL", "ASSIGNMENT", "PRACTICAL"]).default("UNIT_TEST"),
  term: z.string().trim().max(40).optional(),
  marks: z.number().min(0),
  maxMarks: z.number().positive().max(1000),
  takenOn: z.coerce.date().refine((d) => d.getTime() <= Date.now() + 86_400_000, "Date cannot be in the future"),
});
const marksOk = (v: { marks?: number; maxMarks?: number }) => v.marks === undefined || v.maxMarks === undefined || v.marks <= v.maxMarks;
export const assessmentSchema = assessmentBase.refine(marksOk, { message: "Marks cannot exceed maximum marks", path: ["marks"] });
export const assessmentUpdateSchema = assessmentBase.partial().refine(marksOk, { message: "Marks cannot exceed maximum marks", path: ["marks"] });
export const attendanceSchema = z.object({
  entries: z.array(z.object({ date: z.coerce.date(), status: z.enum(["PRESENT", "ABSENT", "LATE"]) })).min(1).max(400),
});
export const teacherFeedbackSchema = z.object({ body: z.string().trim().min(1).max(2000), visibleToStudent: z.boolean().default(false) });
export const importRowsSchema = z.object({
  dryRun: z.boolean().default(true),
  rows: z.array(z.object({
    studentEmail: email,
    subject: z.string().trim().min(1).max(60),
    title: z.string().trim().min(1).max(120).default("Imported assessment"),
    marks: z.number(),
    maxMarks: z.number().positive(),
    takenOn: z.string(),
    type: z.enum(["UNIT_TEST", "MIDTERM", "PRE_BOARD", "FINAL", "ASSIGNMENT", "PRACTICAL"]).default("UNIT_TEST"),
  })).min(1).max(1000),
});

export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(100), email, password,
  role: z.enum(["STUDENT", "TEACHER", "ADMIN"]),
  section: z.string().trim().max(20).optional(),
});
export const roleSchema = z.object({ role: z.enum(["STUDENT", "TEACHER", "ADMIN"]) });
export const statusSchema = z.object({ status: z.enum(["ACTIVE", "DISABLED"]) });
export const assignSchema = z.object({ teacherUserId: z.string().uuid(), studentUserId: z.string().uuid() });
export const sectionSchema = z.object({ section: z.string().trim().max(20).nullable() });
export const referenceImportSchema = z.object({
  rows: z.array(z.object({
    collegeName: z.string().trim().min(2).max(200),
    city: z.string().trim().max(80).optional(),
    state: z.string().trim().max(80).optional(),
    course: z.string().trim().min(2).max(120),
    exam: z.string().trim().min(2).max(60),
    closingPercentile: z.number().min(0).max(100).nullable().optional(),
    closingYear: z.number().int().min(2000).max(2100).nullable().optional(),
    annualFeeInr: z.number().int().min(0).nullable().optional(),
    minPcmPercent: z.number().min(0).max(100).nullable().optional(),
    sourceName: z.string().trim().min(2).max(200),
    sourceUrl: z.string().url().refine((u) => u.startsWith("https://") || u.startsWith("http://"), "Must be an http(s) URL"),
    retrievedOn: z.string().optional(),
    verified: z.boolean().default(false),
    notes: z.string().max(500).optional(),
  })).min(1).max(2000),
});

export const admissionRecommendSchema = z.object({
  course: z.string().trim().max(100).optional(),
  exam: z.string().trim().max(60).optional(),
  score: z.number().min(0).max(100000).optional(),
  state: z.string().trim().max(80).optional(),
  budgetMaxInr: z.number().int().min(0).optional(),
  pcmPercent: z.number().min(0).max(100).optional(),
  category: z.string().trim().max(40).optional(),
});
export const chatSchema = z.object({ conversationId: z.string().uuid().optional(), message: z.string().trim().min(1).max(2000) });

export const resumeAnalyzeSchema = z.object({
  targetRole: z.string().trim().max(100).optional(),
  jobDescription: z.string().trim().max(8000).optional(),
});

export const careerPrefSchema = z.object({
  interests: tags.optional(), workStyle: z.string().trim().max(40).optional(), domains: tags.optional(),
});
export const careerRecommendSchema = z.object({
  answers: z.record(z.string(), z.array(z.string().max(60)).max(5)).optional(),
});

export const learningGenerateSchema = z.object({
  careerGoal: z.string().trim().min(2).max(100),
  weeklyHours: z.number().int().min(1).max(40).default(6),
  targetDate: z.coerce.date().optional(),
  currentSkills: tags.optional(),
});
export const learningAdjustSchema = z.object({ weeklyHours: z.number().int().min(1).max(40).optional(), targetDate: z.coerce.date().nullable().optional() });
export const learningProgressSchema = z.object({ moduleId: z.string().uuid(), completed: z.boolean() });

export const interviewStartSchema = z.object({
  kind: z.enum(["Technical internship", "College admission", "Behavioural"]),
  targetRole: z.string().trim().min(2).max(100),
  difficulty: z.enum(["Warm-up", "Standard", "Challenge me"]).default("Standard"),
  questionCount: z.number().int().min(3).max(12).default(6),
});
export const interviewAnswerSchema = z.object({
  questionId: z.string().uuid(),
  answer: z.string().trim().max(5000).default(""),
  skip: z.boolean().default(false),
}).refine((v) => v.skip || v.answer.length >= 10, { message: "Write at least a sentence or two, or skip this question", path: ["answer"] });

export const feedbackSchema = z.object({ module: z.string().trim().min(2).max(40), refId: z.string().max(60).optional(), helpful: z.boolean() });
