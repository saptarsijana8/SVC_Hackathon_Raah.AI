import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { corsOrigins, env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { csrfProtect, generalLimiter } from "./middleware/security.js";
import { adminRouter } from "./routes/admin.js";
import { admissionsRouter } from "./routes/admissions.js";
import { authRouter } from "./routes/auth.js";
import { careersRouter } from "./routes/careers.js";
import { interviewsRouter } from "./routes/interviews.js";
import { learningRouter } from "./routes/learning.js";
import { miscRouter } from "./routes/misc.js";
import { performanceRouter } from "./routes/performance.js";
import { resumesRouter } from "./routes/resumes.js";
import { studentsRouter } from "./routes/students.js";
import { teachersRouter } from "./routes/teachers.js";

export interface AppOptions { trustProxyHops?: number }

export function createApp(options: AppOptions = {}) {
  const app = express();
  app.disable("x-powered-by");
  // Trust exactly the proxy hops that really exist (the bundled nginx = 1). The backend port is not published,
  // so a client cannot reach Express directly and supply its own X-Forwarded-For.
  const hops = options.trustProxyHops ?? env.TRUST_PROXY_HOPS ?? (env.NODE_ENV === "production" ? 1 : 0);
  if (hops > 0) app.set("trust proxy", hops);
  app.use(helmet());
  app.use(cors({
    origin: (origin, cb) => cb(null, !origin || corsOrigins.includes(origin)),
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use("/api/v1", generalLimiter, csrfProtect);

  const v1 = express.Router();
  v1.use(miscRouter);
  v1.use("/auth", authRouter);
  v1.use("/students", studentsRouter);
  v1.use("/teachers", teachersRouter);
  v1.use("/admin", adminRouter);
  v1.use("/admissions", admissionsRouter);
  v1.use("/resumes", resumesRouter);
  v1.use("/careers", careersRouter);
  v1.use("/learning-paths", learningRouter);
  v1.use("/interviews", interviewsRouter);
  v1.use("/performance", performanceRouter);
  app.use("/api/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
