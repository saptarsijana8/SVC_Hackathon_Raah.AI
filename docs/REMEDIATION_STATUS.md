# Remediation status (audit of 13 Dec 2026)

Work is committed one item per commit (`git log --oneline`). The imported snapshot is the first commit; no earlier
history was supplied with the archive.

## Done (committed, all checks green)

| Audit ID | Change | Tests |
|---|---|---|
| H-1 | multer ^2.0.2; also nodemailer 10, zod 4, `effect` override so `npm audit --omit=dev` is clean; CI audit job | upload tests in `modules.test.ts` |
| H-3 | backend port unpublished; `TRUST_PROXY_HOPS`; nginx overwrites `X-Forwarded-For`; per-account failed-login lock | `ratelimit.test.ts` |
| H-2 | strict limiter only on credential routes; login keyed by IP+email | `ratelimit.test.ts` |
| M-3 | production exits unless `COOKIE_SECURE=true`; CSP / X-Frame-Options / Referrer-Policy / HSTS in nginx; fonts self-hosted | `config.test.ts` |
| M-1 | email verification disabled for hackathon demo (no SMTP); students auto-verified on register | `verification.test.ts` |
| M-2 | per-user daily AI quota, resume cap, storage alert | `quota.test.ts` |
| M-4, L-1, L-3, L-4 | no access token in JSON; atomic refresh; one live reset link; password to delete account | `auth-lifecycle.test.ts` |
| L-12 (part) | single frontend lockfile (npm) | build |
| I-2 | Google Fonts removed | `config.test.ts` |

## Not done yet

M-5, M-6, M-10 (item 8); M-7, E-3 (item 9); M-9 UI (item 10); L-6 to L-9 (item 11); E-1, E-2, E-4, E-5, L-5
(item 12); App.tsx split, Zod on AI responses, stale docs, L-10, L-11, L-13 (item 13); role-matrix, upload-abuse,
Playwright, full CI, pip-audit, image scan (item 14); LICENSE/CREDITS/provenance (item 15); demo and polish (item 16).
M-8 is only partly addressed: the committed SQL applies cleanly to PostgreSQL 16, but `prisma migrate dev` / drift
diff could not be run (Prisma engine download was blocked) and the two newer migrations are hand-written.

## Running the checks locally

```
# PostgreSQL with a role raah/raah and database raah_test, then apply every migration in prisma/migrations in order
cd backend && npm ci && npx prisma generate && PYTHON=../ai-service/.venv/bin/python npx vitest run
cd ../ai-service && python -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python -m pytest -q
cd ../frontend && npm ci && npx tsc --noEmit && npm run build
```

## Deployment notes introduced by these fixes

* `docker compose up` now needs real SMTP settings and `COOKIE_SECURE=true` (default) behind HTTPS; the API
  container has no host port. See `backend/.env.example` for the new variables (`TRUST_PROXY_HOPS`,
  `LOGIN_MAX_FAILURES`, `AI_DAILY_QUOTA`, `MAX_RESUMES_PER_USER`, `REFRESH_RACE_GRACE_MS`, ...).
* New migrations: `20261213010000_login_failure`, `20261213020000_ai_usage` (applied by `prisma migrate deploy`).
* Deleting an account now requires the password in the request body.
