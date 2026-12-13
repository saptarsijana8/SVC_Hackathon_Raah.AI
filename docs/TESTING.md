# Testing

```bash
# AI service (pytest)
cd ai-service && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && pytest -q

# Backend (Vitest + Supertest), with PostgreSQL and the FastAPI service started for integration tests
createdb raah_test            # user raah / password raah, or set TEST_DATABASE_URL
psql "$TEST_DATABASE_URL" -f backend/prisma/migrations/20261213000000_init/migration.sql
cd backend && npm test
# On Windows, set PYTHON to the Python executable path, or create ai-service/.venv with Scripts/python.exe.
# Isolated mailer unit test (does not start FastAPI): set SKIP_AI_TEST_SERVICE=true and run Vitest on tests/mailer.test.ts.

# Types / builds
cd backend && npm run typecheck && npm run build
cd frontend && pnpm exec tsc --noEmit && pnpm run build
docker compose build
```

Covered by the existing API suite: registration, login, invalid credentials, JWT tampering/expiry/forged role, refresh rotation + reuse detection, CSRF, verification & reset flows, disabled accounts, RBAC for all three roles, teacher-to-student ownership, assessment/attendance/feedback CRUD and validation, CSV import validation, admin user/role/status/assignment/audit/last-admin rules, admission import/recommend/chat/shortlist, resume upload hardening + real analysis + ownership + deletion, careers, learning progress, interview sessions, performance (insufficient vs real estimate), AI-outage behaviour, export and account deletion, HTTP hardening. `mailer.test.ts` checks SMTP transport setup and message delivery arguments.

Not covered: rate-limit thresholds, LLM calls against a real provider (provider layer is tested with a fake), browser/UI automation, and verification against a live SMTP provider.
