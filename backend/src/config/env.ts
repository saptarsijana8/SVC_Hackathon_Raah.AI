import "dotenv/config";
import { z } from "zod";

const bool = z.enum(["true", "false"]).transform((v) => v === "true");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  ACCESS_TTL_MIN: z.coerce.number().default(15),
  REFRESH_TTL_DAYS: z.coerce.number().default(14),
  COOKIE_SECURE: bool.default(false),
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  AI_SERVICE_URL: z.string().url().default("http://localhost:8000"),
  AI_INTERNAL_TOKEN: z.string().min(16, "AI_INTERNAL_TOKEN must be at least 16 characters"),
  AI_TIMEOUT_MS: z.coerce.number().default(60000),
  UPLOAD_DIR: z.string().default("./storage/uploads"),
  MAX_UPLOAD_MB: z.coerce.number().default(10),
  EMAIL_MODE: z.enum(["console", "smtp"]).default("console"),
  // Defaults to true in production, false otherwise (demo mode without SMTP).
  EMAIL_VERIFICATION_REQUIRED: bool.optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: bool.default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default("Raah.AI <no-reply@raah.ai>"),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),
  // When true (never in production) auth endpoints echo verification / reset codes so the flow can be tested without email.
  EXPOSE_DEV_TOKENS: bool.default(false),
  // Test/API-client credential path (M-4): accept `Authorization: Bearer` and a body refreshToken. Browsers never need
  // this - the SPA uses HttpOnly cookies - so it is off by default and refused in production.
  ALLOW_BEARER_AUTH: bool.default(false),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().default(20),
  RATE_LIMIT_GENERAL_MAX: z.coerce.number().default(300),
  RATE_LIMIT_AI_MAX: z.coerce.number().default(20),
  // Number of reverse-proxy hops in front of the API whose X-Forwarded-For entry is trusted.
  // Unset means 1 in production (the bundled nginx) and 0 elsewhere. Never raise it above the real hop count.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).optional(),
  // M-2 cost and storage controls (per user, per UTC day / in total).
  AI_DAILY_QUOTA: z.coerce.number().int().min(1).default(60),
  MAX_RESUMES_PER_USER: z.coerce.number().int().min(1).default(5),
  // Log a warning (and flag it on the admin dashboard) when stored resumes exceed this many MB.
  UPLOAD_ALERT_MB: z.coerce.number().min(1).default(2048),
  // L-1: a refresh token that was rotated less than this many ms ago is treated as a lost race (retryable 401, family
  // kept) instead of theft. 0 = strict reuse detection. Within the window a replay yields nothing: no token is issued.
  REFRESH_RACE_GRACE_MS: z.coerce.number().int().min(0).max(10_000).default(0),
  // Per-account lock: after this many failures inside the window, further sign-ins for that email are refused.
  LOGIN_MAX_FAILURES: z.coerce.number().int().min(1).default(8),
  LOGIN_FAILURE_WINDOW_MIN: z.coerce.number().int().min(1).default(15),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:\n", parsed.error.flatten().fieldErrors);
  process.exit(1);
}
export const env = {
  ...parsed.data,
  EMAIL_VERIFICATION_REQUIRED: parsed.data.EMAIL_VERIFICATION_REQUIRED ?? parsed.data.NODE_ENV === "production",
};
if (env.NODE_ENV === "production" && env.EXPOSE_DEV_TOKENS) {
  console.error("EXPOSE_DEV_TOKENS must not be enabled in production");
  process.exit(1);
}
if (env.NODE_ENV === "production" && env.ALLOW_BEARER_AUTH) {
  console.error("ALLOW_BEARER_AUTH must not be enabled in production");
  process.exit(1);
}
if (env.NODE_ENV === "production" && !env.COOKIE_SECURE) {
  console.error("Production requires COOKIE_SECURE=true (serve the site over HTTPS; session cookies must not travel in clear text)");
  process.exit(1);
}
if (env.COOKIE_SAMESITE === "none" && !env.COOKIE_SECURE) {
  console.error("COOKIE_SAMESITE=none requires COOKIE_SECURE=true");
  process.exit(1);
}
if (env.EMAIL_MODE === "smtp" && (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS)) {
  console.error("EMAIL_MODE=smtp requires SMTP_HOST, SMTP_USER and SMTP_PASS");
  process.exit(1);
}
if (env.NODE_ENV === "production" && env.EMAIL_MODE !== "smtp") {
  console.error("Production requires EMAIL_MODE=smtp so account verification and reset mail can be delivered");
  process.exit(1);
}
export const corsOrigins = env.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
