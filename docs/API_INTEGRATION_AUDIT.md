# Frontend/API Integration Audit

Audit date: 14 December 2026. This document records the verified route families and concrete gaps found during source inspection. It does not claim a live integration run.

## Contract map

| Frontend workflow | Express route family | Auth/authorization | Contract notes |
|---|---|---|---|
| Session and account | `/auth/*` | Cookie session; CSRF on writes | API client expects `{success,data}` envelopes; refresh is attempted once after protected 401s. Login/registration must remain usable before a CSRF session cookie exists. |
| Profile, dashboard, academics, export, deletion | `/students/*` | Student role; own user/profile; verified student for most operations | Profile is Zod partial-update data. Account deletion requires `confirm: "DELETE"` and password. |
| Admission references, recommendations, shortlist, chat, conversations | `/admissions/*` | Student role, verified email, own conversations/shortlists | Recommendation fields are optional; references are passed to FastAPI with source and verification flags. Conversation IDs are checked against the current user. |
| Academic/teacher workflows | `/teachers/*` | Teacher role and assigned-student checks | Attendance, assessment and feedback payloads use Zod schemas. Confirm assignment behavior in a database-backed integration run. |
| Resume upload/history | `/resumes/*` | Student role and own resume IDs | Upload uses `FormData`; the browser must set the multipart boundary. File ownership is enforced server-side. |
| Careers | `/careers/*` | Student role; current profile/preferences | Request preference and recommendation bodies are validated; inspect response fields before rendering. |
| Learning paths | `/learning-paths/*` | Student role and own path/module IDs | Generation, adjustment and progress operations are persisted by backend routes. |
| Interviews | `/interviews/*` | Student role and own session/question IDs | Start/answer/history APIs use structured session data; verify completed-session resume/review behavior. |
| Performance | `/performance/*` | Student role; own academic records | Predictions are based on recorded assessments and can return insufficient-data state. |
| Administration | `/admin/*` | Admin role | User/role/reference operations require administrative access. |

## Concrete issues identified

- `frontend/src/pages/AdmissionPage.tsx`: “Compare now” previously had no action; it now compares the fetched records and their source metadata. Conversation history now loads from the current user's records and supports deletion through a new ownership-checked route.
- `frontend/src/pages/OnboardingPage.tsx`: previously lost controlled values and hardcoded consent/preferences. Fixed; it now sends fields accepted by `studentProfileSchema` and retrieves the profile after save.
- `frontend/src/services/api.ts`: previously parsed only cookies separated by exactly semicolon plus space and did not URL-decode. Fixed with trimmed segment parsing and safe decoding.
- Admission cards label `fit_estimate` as cutoff proximity/compatibility and show the cutoff year, verification state and source. Backend classification withholds it for unverified, missing-year, missing-cutoff and stale records.

## Error and transport behavior

- The API client sends credentials, sends `X-CSRF-Token` on writes when the readable cookie exists, and validates both HTTP status and `{success}` response envelope.
- Protected 401s trigger one refresh attempt; auth endpoints do not enter the refresh loop.
- Backend errors use the common `{success:false,error:{code,message,details?}}` format. Network failures are converted to `ApiError` with code `NETWORK`.
- The backend CSRF middleware rejects state-changing cookie-authenticated requests when the CSRF cookie/header pair is absent or mismatched; unauthenticated signup/login remains exempt.

## Verification still required

Run the backend integration suite against PostgreSQL and frontend flows against the running stack. Confirm each listed family's HTTP method, exact DTO, status code, ownership rejection, persistence after refresh, and error presentation. Do not treat this source inspection as proof of deployment behavior.
