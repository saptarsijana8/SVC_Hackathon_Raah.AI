# Raah.AI Hackathon Demo

## Demonstration flow (5–7 minutes)

Use a clearly identified development account and sample records only. Confirm the stack and seed data are available before presenting; do not imply that unconfigured external services are live.

1. **Problem and product (30 sec):** Students often face disconnected admission, career and skill planning. Raah.AI brings those steps into one student profile.
2. **Student start (45 sec):** Sign in and complete onboarding. Show stage, stream, interests, skills, goals, timeline and the two independent optional consents.
3. **Admission guidance (60 sec):** Enter an exam and score. Explain source year and verification labels; show insufficient data when no verified cutoff exists. Never call a historical cutoff comparison guaranteed admission.
4. **Resume analysis (45 sec):** Upload a sample PDF/DOCX, review extracted information and recommendations, and explain any internal rubric as heuristic rather than an externally validated ATS score.
5. **Career and learning (60 sec):** Generate career suggestions from profile information, inspect reasons and skill gaps, then create a path and mark a module complete.
6. **Performance and interview (60 sec):** Show the insufficient-data state or evaluated walk-forward result. Complete one interview question and review the structured feedback.
7. **Teacher and admin (45 sec):** Show only assigned students and demonstrate a real attendance or assessment action. Show reference imports/admin controls only with an admin account.
8. **Architecture and privacy (45 sec):** Explain React → Express/Prisma/PostgreSQL and private FastAPI service; Express owns identity and permissions, while the AI service receives only the input needed for the task.

## Judge questions

- **What is innovative?** The workflow connects student context across admissions, careers and learning, with source-aware admissions instead of invented cutoff claims.
- **How is it different?** It combines planning and progress workflows in one profile; validate this positioning against current products before making market exclusivity claims.
- **How does performance prediction work?** Per-subject historical assessment series are evaluated with walk-forward error against simple baselines. The output includes an uncertainty range and insufficient-data state; it is not a guarantee.
- **How do you reduce hallucinations?** Admission matching is deterministic and source-bound. Optional LLM outputs are schema-validated and constrained to retrieved references; fallback content is labeled.
- **How is student data protected?** The backend enforces authentication, role and object ownership; session cookies and CSRF checks protect browser writes; uploaded files remain outside public web roots.
- **What happens if AI is unavailable?** Deterministic workflows continue where supported. Provider-backed features use a labeled fallback or return an explicit service error, depending on the route.
- **How can it scale?** The API, AI service, database and frontend are separate containers; production scaling still requires deployment-specific capacity, storage and database planning.
- **What are current limitations?** Cutoff coverage depends on verified administrative imports; model performance evidence is per student and may be sparse; real external provider and deployment behavior need configured credentials and infrastructure.

## Honest component labels

- **Traditional backend logic:** authentication, authorization, persistence, shortlist, profile and progress tracking.
- **Machine learning:** performance regressors evaluated against baseline models when sufficient history exists.
- **Rule-based intelligence:** admission cutoff comparison and structured fallback recommendations.
- **External LLM:** optional narrative assistance only when configured; never label a deterministic fallback as LLM output.
