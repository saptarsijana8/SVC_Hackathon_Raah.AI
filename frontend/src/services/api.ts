// Centralised API client for the Raah.AI backend. Session lives in HttpOnly cookies; the CSRF token cookie is echoed in a header.
const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "/api/v1";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
interface Envelope<T> { success: boolean; data?: T; error?: { code: string; message: string; details?: unknown } }

const csrf = () => {
  const pair = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("raah_csrf="));
  if (!pair) return "";
  try { return decodeURIComponent(pair.slice("raah_csrf=".length)); }
  catch { return ""; }
};

async function refreshOnce(): Promise<void> {
  try { await raw("POST", "/auth/refresh", undefined, false); }
  catch (e) {
    if (e instanceof ApiError && e.code === "REFRESH_RACE") { await new Promise((r) => setTimeout(r, 400)); await raw("POST", "/auth/refresh", undefined, false); return; }
    throw e;
  }
}

async function raw<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const isForm = body instanceof FormData;
  const csrfToken = method === "GET" ? "" : csrf();
  const res = await fetch(`${BASE}${path}`, {
    method, credentials: "include",
    headers: { ...(body && !isForm ? { "Content-Type": "application/json" } : {}), ...(method !== "GET" && csrfToken ? { "X-CSRF-Token": csrfToken } : {}) },
    body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
  }).catch(() => { throw new ApiError(0, "NETWORK", "You appear to be offline. Your progress is safe."); });
  if (res.status === 401 && retry && !path.startsWith("/auth/")) {
    // Access token expired: rotate the refresh token once, then retry.
    // If another tab rotated the token at the same instant (REFRESH_RACE) its new cookie is already in the shared
    // jar, so wait a beat and use it instead of giving up.
    try { await refreshOnce(); return raw<T>(method, path, body, false); } catch { /* fall through */ }
  }
  const json = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !json?.success) throw new ApiError(res.status, json?.error?.code ?? "UNKNOWN", json?.error?.message ?? "Something went wrong", json?.error?.details);
  return json.data as T;
}

export const api = {
  get: <T>(p: string) => raw<T>("GET", p),
  post: <T>(p: string, b?: unknown) => raw<T>("POST", p, b ?? {}),
  put: <T>(p: string, b?: unknown) => raw<T>("PUT", p, b ?? {}),
  patch: <T>(p: string, b?: unknown) => raw<T>("PATCH", p, b ?? {}),
  del: <T>(p: string, b?: unknown) => raw<T>("DELETE", p, b ?? {}),
  upload: <T>(p: string, form: FormData) => raw<T>("POST", p, form),
};

export type Role = "STUDENT" | "TEACHER" | "ADMIN";
export interface SessionUser { id: string; email: string; name: string; role: Role; emailVerified: boolean }

export const auth = {
  register: (d: { name: string; email: string; password: string; acceptTerms: true }) => api.post<{ user: SessionUser }>("/auth/register", d),
  login: (email: string, password: string) => api.post<{ user: SessionUser }>("/auth/login", { email, password }),
  logout: () => api.post("/auth/logout"),
  me: () => api.get<SessionUser & { onboardingDone: boolean | null }>("/auth/me"),
  forgot: (email: string) => api.post("/auth/forgot", { email }),
  reset: (token: string, password: string) => api.post("/auth/reset", { token, password }),
};

export interface StudentDashboard {
  greetingName: string;
  profileCompleteness: number;
  actions: { key: string; title: string; text: string; target: string }[];
  learning: { title: string; percent: number; completed: number; total: number; next: { title: string; level: string; estimatedHours: number } | null } | null;
  latestResume: { overallScore: number | null; targetRole: string | null; createdAt: string } | null;
  shortlist: { id: string; collegeName: string; city: string | null; state: string | null; course: string }[];
  lastInterview: { kind: string; overallScore: number | null } | null;
}

export interface StudentProfile {
  name?: string;
  stage?: string | null;
  stream?: string | null;
  board?: string | null;
  city?: string | null;
  state?: string | null;
  skills?: string[];
  interests?: string[];
  goals?: string[];
  consentCrossModule?: boolean;
  consentPersonalise?: boolean;
  consentEmailUpdates?: boolean;
  user?: { email: string };
  [key: string]: unknown;
}

export interface StudentAcademics {
  subjects: { subject: string; average: number; change: number | null }[];
  attendance: { percent: number | null; total: number; days: { date: string; status: string }[] };
  assessments: { id: string; subject: string; title: string; marks: number; maxMarks: number; takenOn: string }[];
  feedback: { id: string; body: string; teacherName: string; createdAt: string }[];
}

export const studentApi = {
  dashboard: () => api.get<StudentDashboard>("/students/dashboard"),
  profile: () => api.get<StudentProfile>("/students/me"),
  saveProfile: (data: Record<string, unknown>) => api.put<StudentProfile>("/students/me", data),
  academics: () => api.get<StudentAcademics>("/students/academics"),
  exportData: () => api.get<Record<string, unknown>>("/students/me/export"),
  deleteAccount: (password: string) => api.del<{ deleted: boolean }>("/students/me", { confirm: "DELETE", password }),
};
