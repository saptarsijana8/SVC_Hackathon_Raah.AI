# Implementation Plan

Status updated 14 December 2026. This is a tracked delivery plan for the existing application.

1. **Audit and map** — inspect the existing stack, routes, schemas, AI service and deployment files; record findings in `PROJECT_AUDIT.md` and `docs/API_INTEGRATION_AUDIT.md`. In progress.
2. **Critical data and security fixes** — repair CSRF extraction; make onboarding stateful and verify persistence; make admission output depend on verified source data; check ownership and upload/session boundaries. Critical frontend and admission fixes implemented; remaining security review continues.
3. **API and persistence workflows** — compare frontend calls against Express routes and schemas; close gaps in college comparison and admission chat history; verify loading/error/empty states.
4. **Seven product modules** — audit admissions, student management, performance, resume, careers, learning and interview workflows end to end; complete only against existing persisted APIs.
5. **AI/ML quality** — check validation, leakage controls, uncertainty, fallback labeling and output schemas; document what is deterministic, model-based and provider-generated.
6. **UX and accessibility** — remove nonfunctional controls, improve responsive states, data visualization and keyboard/screen-reader behavior.
7. **Database and authorization** — verify migration history, constraints, role checks, object ownership, export and deletion behavior against a clean and populated database.
8. **Verification** — run the available type checks, builds and unit/integration suites requested in the project brief; record actual results and environmental blockers.
9. **Deployment** — validate Compose build and startup, health checks, secrets and production config where Docker and credentials are available.
10. **Demo readiness** — keep README, architecture, API audit, security notes and `docs/HACKATHON_DEMO.md` aligned with verified functionality.

## Completion rule

Do not mark a capability complete based on its page existing. Require a request/response contract, persistence where applicable, authorization, useful failure behavior and an executed verification appropriate to the capability. Record unavailable external prerequisites rather than claiming success.
