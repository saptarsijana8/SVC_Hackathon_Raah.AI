import { Router } from "express";
import crypto from "node:crypto";
import multer from "multer";
import { prisma } from "../db.js";
import { env } from "../config/env.js";
import { authenticate, requireRole, requireVerifiedStudent } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/security.js";
import { aiQuota } from "../middleware/quota.js";
import { body } from "../middleware/validate.js";
import { ai } from "../services/aiClient.js";
import { storage } from "../services/storage.js";
import { AppError, notFound, ok, wrap } from "../utils/errors.js";
import { log } from "../utils/logger.js";
import { audit } from "../utils/audit.js";
import { sha256 } from "../utils/crypto.js";
import { resumeAnalyzeSchema } from "../validators/index.js";

export const resumesRouter = Router();
resumesRouter.use(authenticate, requireVerifiedStudent);

const TYPES = {
  pdf: { mime: "application/pdf", magic: Buffer.from("%PDF-") },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]) },
} as const;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 5 },
  fileFilter: (_req, file, cb) => {
    const ext = file.originalname.toLowerCase().split(".").pop() ?? "";
    const spec = TYPES[ext as keyof typeof TYPES];
    if (!spec || file.mimetype !== spec.mime) return cb(new AppError(400, "UNSUPPORTED_FILE", "Please upload a PDF or DOCX file"));
    cb(null, true);
  },
});

/** M-2 disk alert: stored resume bytes are tracked in the database, so this is one cheap aggregate. */
export async function storageUsage() {
  const sum = await prisma.resume.aggregate({ where: { deletedAt: null }, _sum: { sizeBytes: true } });
  const bytes = sum._sum.sizeBytes ?? 0;
  const alertBytes = env.UPLOAD_ALERT_MB * 1024 * 1024;
  return { bytes, alertBytes, alert: bytes > alertBytes };
}
async function warnIfStorageHigh() {
  const u = await storageUsage();
  if (u.alert) log.warn("resume storage above alert threshold", { bytes: u.bytes, alertBytes: u.alertBytes });
}

const sanitiseName = (n: string) => n.replace(/[^\w.\- ()]/g, "_").slice(0, 120);

async function ownedResume(req: import("express").Request) {
  const r = await prisma.resume.findFirst({ where: { id: req.params.id, deletedAt: null, ...(req.user!.role === "ADMIN" ? {} : { userId: req.user!.id }) } });
  if (!r) throw notFound("Resume not found"); // same response for "not yours" and "doesn't exist"
  // M-5: an admin opening someone else's resume leaves an audit record.
  if (req.user!.role === "ADMIN" && r.userId !== req.user!.id) {
    await audit(req, req.user!.id, "admin.read_resume", "resume", r.id, { path: req.path });
  }
  return r;
}

const resumeLimitError = () => new AppError(409, "RESUME_LIMIT", `You can keep up to ${env.MAX_RESUMES_PER_USER} resumes. Delete one to upload another.`, { limit: env.MAX_RESUMES_PER_USER });
const liveResumes = (db: Pick<typeof prisma, "resume">, userId: string) => db.resume.count({ where: { userId, deletedAt: null } });

// The cap is checked before multer buffers the body (cheap rejection, no 10 MB in memory) and again, under a
// per-user advisory lock, when the row is created so parallel uploads cannot slip past it.
resumesRouter.post("/upload", requireRole("STUDENT"), wrap(async (req, _res, next) => {
  if ((await liveResumes(prisma, req.user!.id)) >= env.MAX_RESUMES_PER_USER) throw resumeLimitError();
  next();
}), upload.single("file"), wrap(async (req, res) => {
  const file = req.file;
  if (!file) throw new AppError(400, "NO_FILE", "Choose a PDF or DOCX file to upload");
  const ext = file.originalname.toLowerCase().endsWith(".pdf") ? "pdf" : "docx";
  // Don't trust the declared type: verify the file signature as well.
  if (!file.buffer.subarray(0, TYPES[ext].magic.length).equals(TYPES[ext].magic)) throw new AppError(400, "CORRUPT_FILE", "This file doesn't look like a valid " + ext.toUpperCase());
  if (file.size < 200) throw new AppError(400, "EMPTY_FILE", "This file looks empty");
  const storedName = `${crypto.randomUUID()}.${ext}`;
  await storage.save(storedName, file.buffer);
  let resume;
  try {
    resume = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${req.user!.id}))`;
      if ((await liveResumes(tx, req.user!.id)) >= env.MAX_RESUMES_PER_USER) throw resumeLimitError();
      return tx.resume.create({ data: { userId: req.user!.id, originalName: sanitiseName(file.originalname), storedName, mimeType: file.mimetype, sizeBytes: file.size, sha256: sha256(file.buffer) } });
    });
  } catch (e) {
    await storage.remove(storedName).catch(() => {}); // never leave an orphan file behind
    throw e;
  }
  await warnIfStorageHigh();
  ok(res, { id: resume.id, originalName: resume.originalName, sizeBytes: resume.sizeBytes, createdAt: resume.createdAt }, 201);
}));

resumesRouter.post("/:id/analyze", requireRole("STUDENT"), aiLimiter, aiQuota, wrap(async (req, res) => {
  const resume = await ownedResume(req);
  const { targetRole, jobDescription } = body(req, resumeAnalyzeSchema);
  const data = await storage.read(resume.storedName);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(data)], { type: resume.mimeType }), resume.storedName.endsWith(".pdf") ? "resume.pdf" : "resume.docx");
  if (targetRole) form.append("target_role", targetRole);
  if (jobDescription) form.append("job_description", jobDescription);
  const result = await ai.resumeAnalyze(form);
  const saved = await prisma.resumeAnalysis.create({ data: { resumeId: resume.id, targetRole, jobDescription, overallScore: result.overall_score, result, llmUsed: Boolean(result.llm?.used) } });
  ok(res, { analysisId: saved.id, resumeId: resume.id, targetRole, createdAt: saved.createdAt, ...result }, 201);
}));

resumesRouter.get("/history", requireRole("STUDENT"), wrap(async (req, res) => {
  const rows = await prisma.resumeAnalysis.findMany({ where: { resume: { userId: req.user!.id, deletedAt: null } }, orderBy: { createdAt: "desc" }, take: 50, include: { resume: { select: { id: true, originalName: true } } } });
  ok(res, rows.map((a) => ({ analysisId: a.id, resumeId: a.resume.id, fileName: a.resume.originalName, targetRole: a.targetRole, score: a.overallScore, llmUsed: a.llmUsed, createdAt: a.createdAt })));
}));

resumesRouter.get("/:id", wrap(async (req, res) => {
  const r = await ownedResume(req);
  const analyses = await prisma.resumeAnalysis.findMany({ where: { resumeId: r.id }, orderBy: { createdAt: "desc" }, take: 10 });
  ok(res, { id: r.id, originalName: r.originalName, sizeBytes: r.sizeBytes, createdAt: r.createdAt, latestAnalysis: analyses[0] ? { analysisId: analyses[0].id, createdAt: analyses[0].createdAt, targetRole: analyses[0].targetRole, ...(analyses[0].result as object) } : null, analyses: analyses.map((a) => ({ analysisId: a.id, score: a.overallScore, targetRole: a.targetRole, createdAt: a.createdAt })) });
}));

resumesRouter.get("/:id/analyses/:analysisId", wrap(async (req, res) => {
  const r = await ownedResume(req);
  const a = await prisma.resumeAnalysis.findFirst({ where: { id: req.params.analysisId, resumeId: r.id } });
  if (!a) throw notFound("Analysis not found");
  ok(res, { analysisId: a.id, resumeId: r.id, fileName: r.originalName, targetRole: a.targetRole, createdAt: a.createdAt, ...(a.result as object) });
}));

resumesRouter.get("/:id/file", wrap(async (req, res) => {
  const r = await ownedResume(req);
  const data = await storage.read(r.storedName);
  res.setHeader("Content-Type", r.mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(r.originalName)}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.send(data);
}));

resumesRouter.delete("/:id", requireRole("STUDENT"), wrap(async (req, res) => {
  const r = await ownedResume(req);
  await storage.remove(r.storedName);
  await prisma.$transaction([prisma.resumeAnalysis.deleteMany({ where: { resumeId: r.id } }), prisma.resume.update({ where: { id: r.id }, data: { deletedAt: new Date() } })]);
  ok(res, { deleted: true });
}));
