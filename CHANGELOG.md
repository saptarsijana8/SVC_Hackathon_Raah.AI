# Changelog

## 2026-12-14 — Critical workflow fixes

- Hardened frontend CSRF cookie lookup for whitespace-separated cookies and URL-encoded values.
- Rebuilt onboarding around controlled React state, explicit optional consents, correct stage/stream/interest/skill/experience/goal/timeline fields, and a profile read-back check after save.
- Updated admission matching so unverified, undated or more-than-three-year-old references cannot establish score eligibility or produce a fit score; distinguish borderline, below-historical-cutoff and insufficient-data cases; label qualifying results as historical comparisons, never guarantees.
- Completed college comparison from retrieved records, added admission conversation history loading/deletion with user ownership checks, and displayed source/cutoff dates and missing fields.
- Added the engineering audit and implementation tracking documents. Full module, integration, security and deployment work remains in progress and is not represented as complete.

## Verification for this change

- Frontend typecheck and production build: passed.
- Backend TypeScript check and production build: passed.
- Frontend and backend ESLint: completed with existing `any` warnings; no lint errors.
- Admission rule tests: 9 pure classification tests passed; endpoint tests could not be completed because the local FastAPI TestClient run hangs in this Windows environment.
- Full AI-service tests: blocked at collection by missing `python-docx` (`docx` module).
- Backend integration suite: global setup could not start the AI service because the AI dependencies are incomplete; database-backed integration coverage was not reached.
- Docker and production deployment: not run; Docker Engine was not available.
