# System architecture

```mermaid
flowchart LR
  U[Student, teacher or administrator] -->|HTTPS same-origin; session cookie + CSRF header| F[React 19 + TypeScript + Vite]
  F -->|/api/v1; validated request| E[Express + TypeScript API]
  E -->|Prisma; only database client| P[(PostgreSQL)]
  E -->|private network + internal token; minimum task data| A[FastAPI AI service]
  A -->|optional; structured response| L[Configured LLM provider]
  E -->|private file storage adapter| S[(Resume storage outside public root)]
```

- **Node owns all state**: users, roles, academic records, files metadata, history. It authenticates every request, enforces roles and ownership, then sends the AI service only the data that task needs (e.g. marks and dates for a prediction, never names or emails).
- **AI service is stateless and internal**: no database, no public docs, rejects calls without the shared token. In Docker Compose it publishes no port.
- **AI degrades honestly**: deterministic/ML features always work. LLM output is optional, schema-validated, and labelled (`llm.used`). If the AI service is down the API returns `503 AI_UNAVAILABLE`, never invented results.
- **Why no controllers/repositories folders**: routes call Prisma directly with thin services (`tokens`, `aiClient`, `storage`, `academics`). A separate repository layer would only wrap Prisma one-to-one here.
- **Storage**: `FileStorage` interface with a local-disk implementation (`UPLOAD_DIR`, outside any public directory); swap in S3-compatible storage by implementing the same three methods.
- **Admission guidance**: Express scopes candidate reference records and the AI service classifies only verified cutoff rows; the UI displays the source, year and whether comparison data is missing. Historical compatibility does not imply admission.
- **Student consent**: onboarding records independent cross-module and personalization choices; they default to off and are sent as explicit booleans.
