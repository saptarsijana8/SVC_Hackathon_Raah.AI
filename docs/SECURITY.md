# Security

- **Passwords**: argon2id. Login timing is equalised for unknown emails; wrong-email and wrong-password responses are identical.
- **Sessions**: 15-minute JWT access token + opaque refresh token (stored hashed) in HttpOnly cookies; refresh rotation with **reuse detection** (replaying a rotated token revokes the whole family). Disabling an account or changing a role takes effect on the next request because the user is re-read from the database.
- **CSRF**: double-submit cookie (`raah_csrf` ↔ `X-CSRF-Token`) enforced for cookie-authenticated state-changing requests; SameSite=Lax. Bearer-token requests are exempt.
- **RBAC**: `requireRole` on every router, plus resource ownership checks (teacher↔assigned student, student↔own resume/path/interview/conversation). Non-owned resources return 404.
- **Validation**: Zod on every body/query; Prisma parameterises all SQL; JSON body limit 100 kB.
- **Uploads**: extension + MIME + magic-byte check, size limit, server-generated UUID filename, stored outside web roots with mode 0600, owner/admin-only download, deletion removes the file. The AI parser guards against encrypted PDFs, huge page counts and zip bombs.
- **AI**: internal token (constant-time compare), no public docs, untrusted-text delimiters, schema-validated outputs, citations validated against retrieved data, user content never logged.
- **HTTP**: Helmet headers, strict CORS allow-list with credentials, rate limits (auth, general, AI).
- **Audit log**: role changes, account enable/disable, user creation, assignments, imports, password resets, data export/deletion.
- **Secrets**: only via environment variables; `.env.example` files contain no real values; `EXPOSE_DEV_TOKENS` is refused in production.

## Known gaps
- `EMAIL_VERIFICATION_REQUIRED` defaults to `true` when `NODE_ENV=production` and `false` otherwise (demo mode without SMTP). When `false`, students are auto-verified on registration and `requireVerifiedStudent` allows access; when `true`, unverified students receive `403 EMAIL_NOT_VERIFIED` until verified.
- Email uses SMTP when configured (`EMAIL_MODE`, `SMTP_*`); the console fallback is development only and production refuses it.
- Admin reads of another user's resume are audited (`admin.read_resume`), but admins can still read them.
- No malware scanning of uploads; no S3 storage implementation yet.
- Run behind HTTPS and set `COOKIE_SECURE=true` and `trust proxy` appropriately in production.
