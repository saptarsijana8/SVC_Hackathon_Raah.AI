# Database schema (PostgreSQL via Prisma)

Source of truth: `backend/prisma/schema.prisma` (23 models, 8 enums). Initial SQL: `backend/prisma/migrations/20261213000000_init/migration.sql`.

| Area | Models | Key relationships / constraints |
|---|---|---|
| Identity | `User`, `RefreshToken`, `OneTimeToken` | `User.email` unique; refresh tokens stored **hashed**, grouped by `familyId` for reuse detection; one-time codes hashed with attempt counter |
| Profiles | `StudentProfile`, `TeacherProfile`, `TeacherStudentAssignment` | 1:1 with `User`; assignment unique on (teacher, student) |
| Academics (teacher-controlled) | `Assessment`, `Attendance`, `TeacherFeedback` | cascade on student delete; attendance unique per (student, date); feedback has `visibleToStudent` |
| Admissions | `AdmissionReference`, `ShortlistedCollege`, `ChatConversation`, `ChatMessage` | reference unique on (college, course, exam); cutoff/fee columns nullable until official data is imported |
| Resume | `Resume`, `ResumeAnalysis` | file metadata only (sha256, size, stored uuid name); soft delete via `deletedAt` |
| Careers/Learning | `CareerPreference`, `CareerRecommendation`, `LearningPath`, `LearningModule` | module unique on (path, position); completion tracked per module |
| Interviews | `InterviewSession`, `InterviewQuestion` | question holds answer, rubric evaluation JSON and score |
| Platform | `AiFeedback`, `AuditLog` | audit rows survive actor deletion (`SetNull`) |

Differences from the suggested entity list: `InterviewResponse` is merged into `InterviewQuestion`; `LearningProgress` is the `completed` flag on `LearningModule`; `Subject` is a plain string on `Assessment` to avoid a table that would only hold names.

Migrations: the initial SQL is checked in under `backend/prisma/migrations`. For a fresh database, use `npm run db:migrate` to apply the committed migration history. Do not delete migration files on an existing database. If Prisma reports drift, back up the database, compare the live schema and migration history, then prepare and review a forward-only repair migration.
