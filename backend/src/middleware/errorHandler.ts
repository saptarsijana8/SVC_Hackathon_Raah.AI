import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { AppError } from "../utils/errors.js";
import { log } from "../utils/logger.js";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Route not found" } });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    return res.status(tooBig ? 413 : 400).json({ success: false, error: { code: tooBig ? "FILE_TOO_LARGE" : "UPLOAD_ERROR", message: tooBig ? "File is too large" : "Upload failed" } });
  }
  if ((err as { type?: string })?.type === "entity.too.large") {
    return res.status(413).json({ success: false, error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" } });
  }
  if (err instanceof SyntaxError && "body" in (err as object)) {
    return res.status(400).json({ success: false, error: { code: "BAD_JSON", message: "Malformed JSON body" } });
  }
  // Unknown error: log details server-side, return a safe generic message.
  log.error("unhandled error", { path: req.path, method: req.method, error: err instanceof Error ? err.message : String(err) });
  res.status(500).json({ success: false, error: { code: "INTERNAL", message: "Something went wrong on our side. Please try again." } });
}
