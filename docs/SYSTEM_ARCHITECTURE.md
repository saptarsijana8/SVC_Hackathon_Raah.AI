# System architecture

```
Browser (React SPA)
   │  same-origin /api  (cookies + CSRF header)
   ▼
Node.js API (Express, TypeScript)  ──►  PostgreSQL (Prisma)   ← the only database client
   │  X-Internal-Token (private network)
   ▼
Python AI service (FastAPI)  ──►  optional LLM provider (Anthropic / OpenAI-compatible)
```

- **Node owns all state**: users, roles, academic records, files metadata, history. It authenticates every request, enforces roles and ownership, then sends the AI service only the data that task needs (e.g. marks and dates for a prediction, never names or emails).
- **AI service is stateless and internal**: no database, no public docs, rejects calls without the shared token. In Docker Compose it publishes no port.
- **AI degrades honestly**: deterministic/ML features always work. LLM output is optional, schema-validated, and labelled (`llm.used`). If the AI service is down the API returns `503 AI_UNAVAILABLE`, never invented results.
- **Why no controllers/repositories folders**: routes call Prisma directly with thin services (`tokens`, `aiClient`, `storage`, `academics`). A separate repository layer would only wrap Prisma one-to-one here.
- **Storage**: `FileStorage` interface with a local-disk implementation (`UPLOAD_DIR`, outside any public directory); swap in S3-compatible storage by implementing the same three methods.
