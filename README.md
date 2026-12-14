# Raah.AI — Tumhari Padhai, Career aur Future ka Saathi

Raah.AI is an education and career guidance app for Indian students. It combines a React interface, an Express/Prisma API and a FastAPI service. Admission results depend on administrator-imported official reference data; the application does not invent cutoffs or fees.

## Services

- `frontend/`: React 19 + Vite, with the existing visual design.
- `backend/`: Express + TypeScript + Prisma 7 + PostgreSQL, with role-based routes and cookie sessions.
- `ai-service/`: FastAPI services for admissions, careers, learning, resumes, interviews and academic support.
- `docker-compose.yml`: PostgreSQL, API, AI service and frontend orchestration.

The existing authentication, onboarding, student, admission, resume, career, learning, interview, academic, profile, teacher and admin screens use the existing APIs. Onboarding now retains and verifies submitted answers; admission comparisons use verified references and provide persistent conversation retrieval. The UI typecheck and production build pass; validate all workflows against a configured database and AI service before deployment.

## Local setup

Prerequisites: Node.js 22+, PostgreSQL 14+, Python 3.11+.

1. Create a PostgreSQL database and set `DATABASE_URL` in `backend/.env`.
2. Configure `AI_INTERNAL_TOKEN` to the same random value in `backend/.env` and `ai-service/.env`.
3. In `ai-service`, create a virtual environment, install `requirements.txt`, then run `uvicorn app.main:app --port 8000`.
4. In `backend`, run `npm ci`, `npm run db:migrate`, and `npm run dev`.
5. In `frontend`, run `npm ci` and `npm run dev`. Vite proxies `/api` to localhost:4000.

For local development, the backend defaults to `EMAIL_MODE=console`; one-time email contents are printed only to the backend development console. To test verification without a provider, set `EXPOSE_DEV_TOKENS=true` in development only.

## Docker Compose

Copy `.env.example` to `.env`, set a strong `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET` (at least 32 characters) and `AI_INTERNAL_TOKEN` (at least 16 characters), and configure `EMAIL_MODE=smtp` plus the SMTP and sender values before starting the production Compose stack. Then run:

```sh
docker compose up --build
```

The UI is at http://localhost:8080 and the API health endpoint is at http://localhost:8080/api/v1/health (the API itself is not published on a host port). The backend applies the committed Prisma migrations before serving traffic. PostgreSQL, AI and API health checks gate dependent services. The image does not insert demonstration data or create credentials.

## First administrator

Create the first production administrator once, after migrations and before exposing the service. In the backend directory, provide BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME and a unique BOOTSTRAP_ADMIN_PASSWORD (at least 12 characters with a number) through your secret manager, then run npm run db:bootstrap-admin. The command refuses to run after an active administrator exists and never changes an existing account's role. Remove the temporary password from the shell or secret store after use.

For local-only sample data, npm run db:seed creates fictional accounts and sample assessments; set SEED_PASSWORD to change the development password. Do not seed production. The seeded college records have no cutoff or fee figures.

## Production email

Production requires `EMAIL_MODE=smtp`; console delivery is development-only. Configure these variables through a deployment secret manager:

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`
- `SMTP_USER`, `SMTP_PASS`
- `EMAIL_FROM` with a sender address accepted by the provider
- `FRONTEND_URL` for secure password reset links

SMTP-compatible SES credentials can be used. Provider credentials, verified sender domains and delivery policies are external setup. Never commit real credentials. Use HTTPS, set `COOKIE_SECURE=true`, and replace every example secret before deployment.

## Admissions data

No college cutoff, fee or eligibility figure is bundled as fact. Until an administrator imports official records, matching entries report “Eligibility not established” when comparison data is absent. Imports need a source name and source URL; verify records and dates before loading them.

## Database migration safety

For a fresh database, `npm run db:migrate` runs the checked-in migrations. To change the schema during development, update the Prisma schema, generate a new migration with `npm run db:migrate:dev -- --name describe-change`, review its SQL, and commit the migration with the schema change.

If Prisma reports drift, stop and compare the database, schema and migration history. Take a backup before any repair. Resolve the exact mismatch with a reviewed forward-only migration. Do not delete migration files or reset an existing database containing data. No destructive repair command is part of this setup.

## Checks

```sh
cd frontend && pnpm run typecheck && pnpm run build
cd backend && npm run typecheck && npm test
cd ai-service && pytest -q
docker compose build
docker compose up
```

Docker checks require Docker Engine. Backend tests that launch the AI service need Python available as `python3`; on Windows, configure that executable for the test runner or run those integration tests in WSL/Linux.

See `docs/API_SPECIFICATION.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/SECURITY.md` and `docs/TESTING.md` for more detail.

Project progress and known verification limits are tracked in [PROJECT_AUDIT.md](PROJECT_AUDIT.md), [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md), [CHANGELOG.md](CHANGELOG.md), [docs/API_INTEGRATION_AUDIT.md](docs/API_INTEGRATION_AUDIT.md) and [docs/HACKATHON_DEMO.md](docs/HACKATHON_DEMO.md).
