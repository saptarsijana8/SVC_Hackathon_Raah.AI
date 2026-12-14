# Credits and provenance

| Material | Use | Tool / source |
|---|---|---|
| Frontend design | UI layout and visual design | Figma (design); implemented in React (`frontend/src/App.tsx`, `frontend/src/styles/`) by the team |
| Database design and related code | Prisma schema, migrations, queries | Generated and refined with Claude (Anthropic) (`backend/prisma/schema.prisma`, `backend/prisma/migrations/`, `backend/src/`), reviewed by the team |
| Development environment | Coding assistance, setup & debugging | Antigravity (AI coding IDE) — environment setup, database migrations/seeding, auth flow updates, and GitHub deployment |
| Logo (`frontend/public/assets/raah-logo.png`) | Branding | Generated with Google's Gemini image model ("Nano Banana") |
| Hero image (`frontend/public/assets/raah-hero.png`) | Landing page | Generated with Google's Gemini image model ("Nano Banana") |
| Fonts (self-hosted) | Typography | Fraunces, Plus Jakarta Sans, and JetBrains Mono via `@fontsource/*` (SIL Open Font License 1.1) |
| npm and PyPI dependencies | Installed packages, not copied | See each package's licence |
| Learning resource links | Links only, no copied text | Publishers named in `ai-service/app/data/resources.py` |
| College and exam reference data | Sample rows, unverified | Official portals listed in `docs/` |

## AI assistance statement
Parts of this project were built with AI tools: Claude (database and application code), Antigravity (development environment, setup, and debugging), Gemini image generation (logo and hero artwork), and Figma for design.
All AI-generated output was reviewed, tested and integrated by the team.
