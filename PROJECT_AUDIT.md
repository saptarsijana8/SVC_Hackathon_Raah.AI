# Raah.AI Project Audit

Audit date: 14 December 2026

## Existing architecture and working foundations

- React 19, TypeScript and Vite frontend; Express/TypeScript backend with Prisma and PostgreSQL; stateless FastAPI AI service.
- Same-origin cookie sessions, refresh-token persistence, CSRF middleware, role-based routes, Zod request validation, account quotas and private upload storage are present.
- Core routes and screens exist for admissions, student academics, performance, resumes, careers, learning paths, interviews, teacher workflows and administration.
- Official admission references are imported by administrators and carry verification/source metadata. AI service is designed to return deterministic fallback responses when optional LLM access is unavailable.
- Existing builds and prior verification results are recorded in `CHANGELOG_IMPLEMENTATION.md`; those results do not establish a complete end-to-end deployment.

## Findings addressed in this change

1. CSRF cookie parsing assumed exactly `"; "` separators and did not decode URL-escaped values. It now trims cookie segments and safely decodes the token. Missing-token errors remain supplied by the backend protection layer, preserving unauthenticated registration/login flows.
2. Onboarding used uncontrolled select elements, discarded field selections, hardcoded experience/timeline/consents, and navigated away without confirming persistence. Answers now live in React state, both consent choices default off, and the saved profile is read back before success.
3. Admission classification previously treated any cutoff row as verified, conflated missing data with scores far below cutoffs, and used a fit score without a clear compatibility label. Only verified, dated cutoffs no more than three years old can produce score-based classifications or fit scores. Outputs distinguish borderline, below historical cutoff, and insufficient verified data, with a non-guarantee explanation.
4. Admission comparison and conversation history are presentationally incomplete in the current UI; these remain implementation items pending broader route/UI work.

## Known limitations requiring environment-backed verification

- No live PostgreSQL, AI provider, SMTP provider, Python runtime or Docker Engine availability has been established by this audit.
- A complete end-to-end workflow, clean database migration, Compose startup, and live LLM behavior therefore remain unverified.
- This audit is an implementation snapshot, not a security certification. Review `docs/SECURITY.md` and `docs/API_INTEGRATION_AUDIT.md` for identified validation scope and residual risks.
