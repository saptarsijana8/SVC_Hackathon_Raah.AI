# API specification (generated from the route files)

Base URL: `/api/v1`. All responses use `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code", "message", "details?" } }`.

Auth: HttpOnly cookies (`raah_access`, `raah_refresh`) with a double-submit CSRF header `X-CSRF-Token` for state-changing cookie requests, **or** `Authorization: Bearer <accessToken>` for API clients.

Status codes: 400 validation, 401 unauthenticated, 403 forbidden, 404 not found (also used for resources you don't own), 409 conflict, 413 too large, 429 rate limited, 503 `AI_UNAVAILABLE`.


## Misc — access: Mixed

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/health` |  |
| GET | `/api/v1/ai/status` |  |
| POST | `/api/v1/feedback` |  |

## Auth — access: Public (rate limited)

| Method | Path | Notes |
|---|---|---|
| POST | `/api/v1/auth/register` |  |
| POST | `/api/v1/auth/login` |  |
| POST | `/api/v1/auth/refresh` |  |
| POST | `/api/v1/auth/logout` |  |
| GET | `/api/v1/auth/me` | Requires login |
| POST | `/api/v1/auth/verify-email` | Requires login |
| POST | `/api/v1/auth/resend-verification` | Requires login |
| POST | `/api/v1/auth/forgot` |  |
| POST | `/api/v1/auth/reset` |  |

## Students — access: STUDENT

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/students/me` |  |
| PUT | `/api/v1/students/me` |  |
| GET | `/api/v1/students/dashboard` |  |
| GET | `/api/v1/students/academics` |  |
| GET | `/api/v1/students/me/export` |  |
| DELETE | `/api/v1/students/me` |  |

## Admissions — access: STUDENT

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/admissions/references` |  |
| POST | `/api/v1/admissions/recommend` |  |
| GET | `/api/v1/admissions/shortlist` |  |
| POST | `/api/v1/admissions/shortlist/:referenceId` |  |
| POST | `/api/v1/admissions/chat` |  |
| GET | `/api/v1/admissions/conversations` |  |
| GET | `/api/v1/admissions/conversations/:id` |  |

## Resumes — access: STUDENT (admin read-only)

| Method | Path | Notes |
|---|---|---|
| POST | `/api/v1/resumes/upload` | multipart/form-data, field `file` (PDF/DOCX, max `MAX_UPLOAD_MB`) |
| POST | `/api/v1/resumes/:id/analyze` |  |
| GET | `/api/v1/resumes/history` |  |
| GET | `/api/v1/resumes/:id` |  |
| GET | `/api/v1/resumes/:id/analyses/:analysisId` |  |
| GET | `/api/v1/resumes/:id/file` |  |
| DELETE | `/api/v1/resumes/:id` |  |

## Careers — access: STUDENT

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/careers/assessment` |  |
| GET | `/api/v1/careers/preferences` |  |
| PUT | `/api/v1/careers/preferences` |  |
| POST | `/api/v1/careers/recommend` |  |
| GET | `/api/v1/careers/recommendations` |  |

## Learning — access: STUDENT

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/learning-paths/goals` |  |
| POST | `/api/v1/learning-paths/generate` |  |
| GET | `/api/v1/learning-paths` |  |
| GET | `/api/v1/learning-paths/:id` |  |
| PATCH | `/api/v1/learning-paths/:id/progress` |  |
| PATCH | `/api/v1/learning-paths/:id` |  |
| DELETE | `/api/v1/learning-paths/:id` |  |

## Interviews — access: STUDENT

| Method | Path | Notes |
|---|---|---|
| POST | `/api/v1/interviews/start` |  |
| POST | `/api/v1/interviews/:id/answer` |  |
| POST | `/api/v1/interviews/:id/complete` |  |
| GET | `/api/v1/interviews/history` |  |
| GET | `/api/v1/interviews/:id` |  |

## Performance — access: STUDENT

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/performance/overview` |  |
| POST | `/api/v1/performance/predict` |  |
| GET | `/api/v1/performance/recommendations` |  |

## Teachers — access: TEACHER

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/teachers/me/students` |  |
| GET | `/api/v1/teachers/overview` |  |
| GET | `/api/v1/teachers/students/:id` |  |
| POST | `/api/v1/teachers/students/:id/assessments` |  |
| PUT | `/api/v1/teachers/students/:id/assessments/:assessmentId` |  |
| DELETE | `/api/v1/teachers/students/:id/assessments/:assessmentId` |  |
| POST | `/api/v1/teachers/students/:id/attendance` |  |
| POST | `/api/v1/teachers/students/:id/feedback` |  |
| GET | `/api/v1/teachers/students/:id/progress` |  |
| POST | `/api/v1/teachers/assessments/import` |  |

## Admin — access: ADMIN

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/admin/dashboard` |  |
| GET | `/api/v1/admin/users` |  |
| POST | `/api/v1/admin/users` |  |
| PUT | `/api/v1/admin/users/:id/role` |  |
| PATCH | `/api/v1/admin/users/:id/status` |  |
| PUT | `/api/v1/admin/students/:userId/section` |  |
| POST | `/api/v1/admin/assignments` |  |
| DELETE | `/api/v1/admin/assignments` |  |
| GET | `/api/v1/admin/audit-logs` |  |
| GET | `/api/v1/admin/admission-references` |  |
| POST | `/api/v1/admin/admission-references/import` |  |

## Internal AI service (not reachable from browsers)

All routes require header `X-Internal-Token` (shared secret). Called only by the backend.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness + whether an LLM is configured |
| POST | `/v1/admission/recommend` | Deterministic eligibility classification against supplied reference rows |
| POST | `/v1/admission/chat` | Reference-grounded answers (LLM optional; honest fallback) |
| POST | `/v1/resume/analyze` | multipart: file, target_role, job_description |
| POST | `/v1/careers/recommend` | Weighted career matching |
| GET/POST | `/v1/learning/goals`, `/v1/learning/generate` | Curated roadmap generation |
| POST | `/v1/interview/questions`, `/v1/interview/evaluate` | Question selection and rubric evaluation |
| POST | `/v1/performance/predict` | scikit-learn walk-forward evaluated estimate |

## Deviations from the suggested contract

- Added: `/auth/verify-email`, `/auth/resend-verification`, `/auth/forgot`, `/auth/reset`, `/students/academics`, `/students/me/export`, `DELETE /students/me`, `/teachers/overview`, `/teachers/assessments/import`, attendance + feedback routes, admission shortlist/conversations, `/careers/assessment`, `/learning-paths/goals`, `/ai/status`, `/feedback`.
- Teachers/admins are created by an admin (`POST /admin/users`); public registration only creates students.
- `GET /students/performance` is served by `/performance/overview` (and the teacher view by `/teachers/students/:id/progress`).
