# AI / ML behaviour

| Module | How it works | Uses an LLM? |
|---|---|---|
| Admission | Compares the student's entered score with the **last published closing value** stored in `AdmissionReference`. ELIGIBLE (≥ closing), POTENTIAL (within 3 points below), otherwise NOT_ESTABLISHED. Never says "not eligible" because cutoffs vary by category/round. Fit estimate = clamp(70 + 6×margin, 5, 98) and only exists when cutoff data exists. Every result carries source name/URL/retrieval date and a disclaimer. | No (deterministic) |
| Admission chat | Retrieves rows by keyword; the model may use **only** those rows; cited ids are validated against what was retrieved; with no rows it refuses to guess and links official portals. Without an LLM it lists the matching rows. | Optional |
| Resume | `pypdf` / `python-docx` extraction with size, page, zip-bomb and signature checks. Rubric: Relevance 30%, Impact 25%, Structure 25%, Clarity 20%, each with a `basis` string. Suggestions derive from findings and quote the resume's own lines as evidence. Resume text goes to the LLM only inside `<untrusted_document>` tags with injection guards. | Optional (narrative only) |
| Careers | 12 curated careers; weighted match: interests 45%, skills 25%, subjects 15%, work style 10%, goals 5%. Reasons, skill gaps, education routes and next steps come from the dataset. **No salary figures are included** because they can't be verified. | Optional (short notes) |
| Learning path | Curated modules (`app/data/learning.py`) ordered by prerequisites; skills the student already has are skipped; hours scale with experience. Resources are top-level official pages only. Unknown goals are rejected rather than invented. | No |
| Interview | Question bank by kind/difficulty (or LLM-generated, schema-validated). Answers scored with a fixed rubric: Relevance 35% (expected-idea coverage), Structure 20% (STAR cues / reasoning phrases), Clarity 20%, Specificity 25%. LLM, if present, adds narrative only and cannot change scores. | Optional |
| Performance | Per-student walk-forward validation across 4 candidates (mean, last-value, LinearRegression, Ridge) using scikit-learn; best model by pooled MAE; reports whether it beat the baselines, number of test points and reliability. Estimate range = ± pooled error (min 2 points). Needs ≥2 subjects with ≥4 assessments and ≥8 total, otherwise `insufficient_data`. | No |

## Honest limits
- The performance model learns from one student's own history, so with few assessments the range is wide; `reliability: "low"` is reported when there are <10 test points. There is no cohort dataset, so no accuracy claim is made.
- Admission quality depends entirely on imported official data (`POST /admin/admission-references/import`). The seed file contains college names and official websites but **no cutoffs or fees**.
- Rubric scores for resumes and interview answers are keyword/structure based; they cannot judge factual correctness.

## LLM configuration
`LLM_PROVIDER=anthropic|openai_compatible`, `LLM_API_KEY`, `LLM_MODEL` (and `LLM_BASE_URL` for compatible providers). Provider code is isolated in `ai-service/app/services/llm.py`. Output is parsed as JSON, validated with Pydantic, retried once, and any failure falls back to the deterministic result with `llm.used=false` and a reason.
