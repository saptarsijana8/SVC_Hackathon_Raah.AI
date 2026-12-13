import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { log } from "../utils/logger.js";

/** Typed boundary to the internal Python AI service. Never exposed to browsers. */
async function request<T>(path: string, init: { method?: string; json?: unknown; form?: FormData; timeoutMs?: number }): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeoutMs ?? env.AI_TIMEOUT_MS);
  try {
    const res = await fetch(`${env.AI_SERVICE_URL}${path}`, {
      method: init.method ?? "POST",
      headers: { "X-Internal-Token": env.AI_INTERNAL_TOKEN, ...(init.json ? { "Content-Type": "application/json" } : {}) },
      body: init.form ?? (init.json ? JSON.stringify(init.json) : undefined),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let payload: any = null;
    try { payload = text ? JSON.parse(text) : null; } catch { /* non-JSON error body */ }
    if (res.ok) return payload as T;
    const detail = payload?.detail;
    if (res.status === 503 || res.status === 502 || res.status === 504) {
      throw new AppError(503, "AI_UNAVAILABLE", typeof detail === "string" ? detail : "The AI service is temporarily unavailable. Your saved work is safe.");
    }
    if (res.status === 422 || res.status === 400) {
      throw new AppError(400, "AI_INPUT_REJECTED", typeof detail === "string" ? detail : "The AI service could not process this input.", Array.isArray(detail) ? detail : undefined);
    }
    log.error("ai service error", { path, status: res.status });
    throw new AppError(502, "AI_ERROR", "The AI service returned an unexpected error.");
  } catch (e) {
    if (e instanceof AppError) throw e;
    log.warn("ai service unreachable", { path, error: e instanceof Error ? e.name : "unknown" });
    throw new AppError(503, "AI_UNAVAILABLE", "The AI service is temporarily unavailable. Your saved work is safe.");
  } finally {
    clearTimeout(timer);
  }
}

export const ai = {
  health: () => request<{ status: string; llm: { configured: boolean; provider: string | null; model: string | null } }>("/health", { method: "GET", timeoutMs: 5000 }),
  admissionRecommend: (b: unknown) => request<any>("/v1/admission/recommend", { json: b }),
  admissionChat: (b: unknown) => request<any>("/v1/admission/chat", { json: b }),
  resumeAnalyze: (form: FormData) => request<any>("/v1/resume/analyze", { form, timeoutMs: 90_000 }),
  careerRecommend: (b: unknown) => request<any>("/v1/careers/recommend", { json: b }),
  learningGoals: () => request<any>("/v1/learning/goals", { method: "GET" }),
  learningGenerate: (b: unknown) => request<any>("/v1/learning/generate", { json: b }),
  interviewQuestions: (b: unknown) => request<any>("/v1/interview/questions", { json: b }),
  interviewEvaluate: (b: unknown) => request<any>("/v1/interview/evaluate", { json: b }),
  performancePredict: (b: unknown) => request<any>("/v1/performance/predict", { json: b }),
};
