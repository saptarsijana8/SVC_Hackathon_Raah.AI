// Minimal structured logger. Never pass passwords, tokens, resume text or other personal content.
const emit = (level: string, msg: string, extra?: Record<string, unknown>) => {
  if (process.env.NODE_ENV === "test") return;
  console.log(JSON.stringify({ t: new Date().toISOString(), level, msg, ...extra }));
};
export const log = {
  info: (m: string, e?: Record<string, unknown>) => emit("info", m, e),
  warn: (m: string, e?: Record<string, unknown>) => emit("warn", m, e),
  error: (m: string, e?: Record<string, unknown>) => emit("error", m, e),
};
