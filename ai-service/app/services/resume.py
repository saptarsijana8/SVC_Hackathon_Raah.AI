"""Resume parsing + transparent rubric scoring. The rubric is deterministic; an LLM (if configured) only adds narrative
suggestions and is told it may not invent experience, education or skills."""
from __future__ import annotations

import io
import re
import zipfile

from app.data.skills import ROLE_KEYS, ROLE_SKILLS, SKILLS
from app.schemas.models import LLMResumeOut
from app.services import llm


class ResumeError(ValueError):
    """User-facing problem with the uploaded file."""


MAX_PAGES = 15
MAX_CHARS = 40000


def extract_text(data: bytes, filename: str) -> str:
    name = filename.lower()
    try:
        if name.endswith(".pdf"):
            if not data.startswith(b"%PDF-"):
                raise ResumeError("This file is not a valid PDF.")
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            if reader.is_encrypted:
                raise ResumeError("This PDF is password protected. Please upload an unlocked copy.")
            if len(reader.pages) > MAX_PAGES:
                raise ResumeError(f"This PDF has {len(reader.pages)} pages; resumes should be at most {MAX_PAGES}.")
            text = "\n".join((p.extract_text() or "") for p in reader.pages)
        elif name.endswith(".docx"):
            if not data.startswith(b"PK"):
                raise ResumeError("This file is not a valid DOCX.")
            with zipfile.ZipFile(io.BytesIO(data)) as z:  # zip-bomb guard before handing to python-docx
                if sum(i.file_size for i in z.infolist()) > 60 * 1024 * 1024:
                    raise ResumeError("This document is unusually large when unpacked.")
            import docx

            d = docx.Document(io.BytesIO(data))
            parts = [p.text for p in d.paragraphs]
            for t in d.tables:
                for row in t.rows:
                    parts.extend(c.text for c in row.cells)
            text = "\n".join(parts)
        else:
            raise ResumeError("Only PDF and DOCX files are supported.")
    except ResumeError:
        raise
    except Exception as e:  # malformed documents must never crash the service
        raise ResumeError("We couldn't read this file. It may be corrupted or scanned as an image.") from e
    text = re.sub(r"[ \t]+", " ", text.replace("\x00", "")).strip()
    if len(text) < 80:
        raise ResumeError("We couldn't find readable text. If this is a scanned image, please upload a text-based PDF or DOCX.")
    return text[:MAX_CHARS]


SECTION_WORDS = {
    "education": ["education", "academic", "qualification"],
    "skills": ["skills", "technical skills", "technologies", "tools"],
    "projects": ["projects", "project work", "academic projects", "personal projects"],
    "experience": ["experience", "work experience", "internship", "internships", "employment", "work history"],
    "certifications": ["certifications", "certificates", "courses", "licenses"],
    "achievements": ["achievements", "awards", "honors", "honours", "accomplishments", "extracurricular", "positions of responsibility"],
    "summary": ["summary", "objective", "profile", "about me", "career objective"],
}
ACTION_VERBS = set("""built created developed designed implemented led managed organised organized analysed analyzed improved reduced increased
launched wrote deployed automated optimised optimized trained tested researched presented coordinated mentored taught won achieved
delivered collaborated maintained integrated migrated configured debugged visualised visualized established initiated produced
solved architected contributed supported planned conducted completed earned secured published""".split())
BULLET = re.compile(r"^\s*[-•*▪●◦·–]\s*")
FIRST_PERSON = re.compile(r"\b(i|my|me|myself)\b", re.I)
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE = re.compile(r"(\+?\d[\d\s-]{8,}\d)")


def detect_sections(text: str) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {}
    current = "header"
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        key = None
        bare = re.sub(r"[:\-–|]+$", "", line).strip().lower()
        if len(bare) <= 40:
            for k, words in SECTION_WORDS.items():
                if bare in words:
                    key = k
                    break
        if key:
            current = key
            sections.setdefault(current, [])
        else:
            sections.setdefault(current, []).append(line)
    return sections


def find_skills(text: str) -> list[str]:
    low = f" {text.lower()} "
    found = []
    for skill, aliases in SKILLS.items():
        for a in aliases:
            pattern = r"(?<![a-z0-9+#.])" + re.escape(a.strip()) + r"(?![a-z0-9+#])"
            if re.search(pattern, low):
                found.append(skill)
                break
    return sorted(found)


def target_skills(role: str | None, jd: str | None) -> tuple[list[str], str]:
    if jd and len(jd.strip()) > 40:
        skills = find_skills(jd)
        if skills:
            return skills, "Skills named in the job description you provided"
    if role:
        r = role.lower()
        for key, words in ROLE_KEYS.items():
            if any(w in r for w in words):
                return ROLE_SKILLS[key], f"Typical skills for “{role}” roles (from our role reference list)"
    return [], "No target role or job description given"


def _bullets(sections: dict[str, list[str]]) -> list[str]:
    out = []
    for key in ("projects", "experience", "achievements"):
        for line in sections.get(key, []):
            clean = BULLET.sub("", line).strip()
            if len(clean.split()) >= 5:
                out.append(clean)
    return out


def _band(score: int) -> str:
    return "strong" if score >= 80 else "good" if score >= 65 else "developing"


def analyze(text: str, role: str | None, jd: str | None) -> dict:
    sections = detect_sections(text)
    words = len(text.split())
    skills = find_skills(text)
    bullets = _bullets(sections)
    has_email = bool(EMAIL.search(text))
    has_phone = bool(PHONE.search(text))

    # --- Structure (25%)
    weights = {"education": 25, "skills": 20, "projects": 20, "experience": 15, "certifications": 5, "achievements": 5}
    structure = sum(w for k, w in weights.items() if sections.get(k)) + (10 if has_email else 0)
    notes = [f"{k.title()} section {'found' if sections.get(k) else 'not found'}" for k in weights]
    if words < 120:
        structure = int(structure * 0.7); notes.append("Very short (<120 words)")
    elif words > 1200:
        structure = int(structure * 0.85); notes.append("Very long (>1200 words)")
    structure = min(100, structure)

    # --- Clarity (20%)
    if bullets:
        lens = [len(b.split()) for b in bullets]
        verb_ratio = sum(1 for b in bullets if b.split()[0].lower().strip(",.") in ACTION_VERBS) / len(bullets)
        good_len = sum(1 for n in lens if 8 <= n <= 28) / len(bullets)
        pronoun_free = 1.0 - min(1.0, sum(1 for b in bullets if FIRST_PERSON.search(b)) / len(bullets))
        clarity = int(round(40 * verb_ratio + 40 * good_len + 20 * pronoun_free))
        clarity_basis = f"{round(verb_ratio * 100)}% of detail lines start with an action verb; {round(good_len * 100)}% are 8–28 words"
    else:
        verb_ratio, clarity = 0.0, 35
        clarity_basis = "Few project/experience detail lines were found to judge"

    # --- Impact (25%)
    if len(bullets) >= 3:
        quant = sum(1 for b in bullets if re.search(r"\d", b)) / len(bullets)
        impact = int(round(min(1.0, quant / 0.4) * 100))
        impact_basis = f"{round(quant * 100)}% of detail lines include a number (target: about 40%)"
    else:
        quant, impact = 0.0, 30
        impact_basis = "Fewer than 3 detail lines found, so impact can't be judged"

    # --- Relevance (30%)
    targets, rel_basis = target_skills(role, jd)
    if targets:
        matched = [s for s in targets if s in skills]
        relevance = int(round(len(matched) / len(targets) * 100))
        missing = [s for s in targets if s not in skills]
        rel_basis += f": you show {len(matched)} of {len(targets)}"
    else:
        matched, missing = skills, []
        relevance = min(100, len(skills) * 12)
        rel_basis += f"; scored on {len(skills)} recognised skills"

    overall = int(round(0.25 * structure + 0.20 * clarity + 0.25 * impact + 0.30 * relevance))

    suggestions: list[dict] = []
    weak = next((b for b in bullets if not re.search(r"\d", b)), None)
    if impact < 60:
        suggestions.append({"priority": "High impact", "title": "Add a measurable outcome", "detail": "Where it is truthful, mention numbers such as users, dataset size, accuracy, time saved or team size.", "evidence": (weak[:120] if weak else None)})
    if bullets and verb_ratio < 0.6:
        suggestions.append({"priority": "High impact", "title": "Make your role clearer", "detail": "Start detail lines with what you personally did (built, analysed, led, improved).", "evidence": next((b[:120] for b in bullets if b.split()[0].lower() not in ACTION_VERBS), None)})
    for k in ("projects", "skills", "education"):
        if not sections.get(k):
            suggestions.append({"priority": "High impact", "title": f"Add a {k.title()} section", "detail": f"No clearly labelled {k} section was detected. Use a plain heading such as “{k.title()}”.", "evidence": None})
    if not has_email:
        suggestions.append({"priority": "Worth reviewing", "title": "Add contact details", "detail": "No email address was detected.", "evidence": None})
    if missing:
        suggestions.append({"priority": "Worth reviewing", "title": "Consider these skills only if you have them", "detail": "Similar roles often mention: " + ", ".join(missing[:5]) + ". Add them only where you can back them up with real experience.", "evidence": None})
    if not suggestions:
        suggestions.append({"priority": "Worth reviewing", "title": "Tailor for each application", "detail": "Your resume covers the basics. Reorder projects so the most relevant one appears first.", "evidence": None})

    result = {
        "overall_score": overall, "band": _band(overall),
        "section_scores": [
            {"name": "Relevance", "score": relevance, "basis": rel_basis},
            {"name": "Impact", "score": impact, "basis": impact_basis},
            {"name": "Clarity", "score": clarity, "basis": clarity_basis},
            {"name": "Structure", "score": structure, "basis": "; ".join(notes)},
        ],
        "weights": {"Relevance": 0.30, "Impact": 0.25, "Structure": 0.25, "Clarity": 0.20},
        "parsed": {
            "word_count": words, "sections_found": sorted(k for k, v in sections.items() if v and k != "header"),
            "skills": skills, "education": sections.get("education", [])[:6], "projects": sections.get("projects", [])[:12],
            "experience": sections.get("experience", [])[:12], "certifications": sections.get("certifications", [])[:8],
            "has_email": has_email, "has_phone": has_phone,
        },
        "skills": {"matched": matched, "missing": missing},
        "missing_sections": [k for k in ("education", "skills", "projects", "experience") if not sections.get(k)],
        "suggestions": suggestions[:6], "summary": None, "strengths": [],
        "rubric_note": "Scores come from the transparent rubric above. They describe the document, not your worth or potential.",
        "llm": {"used": False, "reason": None},
    }
    enrich(result, text, role)
    return result


def enrich(result: dict, text: str, role: str | None) -> None:
    if llm.get_provider() is None:
        result["llm"]["reason"] = "No LLM provider configured; showing rubric-based analysis only."
        return
    system = ("You review student resumes. Use ONLY facts present in the resume text. Never invent experience, education, skills, employers or numbers. "
              "Never tell the student to claim something they have not done. Return JSON: {\"summary\": string (<=3 sentences), \"strengths\": [up to 3 strings], "
              "\"suggestions\": [up to 3 objects {\"title\": string, \"detail\": string}]}.")
    facts = {"scores": {s["name"]: s["score"] for s in result["section_scores"]}, "skills_found": result["parsed"]["skills"], "target_role": role}
    try:
        out = llm.complete_json(LLMResumeOut, system, f"FINDINGS: {facts}\n\nRESUME:\n{llm.wrap_untrusted(text)}", max_tokens=900)
    except (llm.LLMUnavailable, llm.LLMInvalidOutput) as e:
        result["llm"]["reason"] = f"AI narrative unavailable ({type(e).__name__}); showing rubric-based analysis only."
        return
    result["summary"], result["strengths"] = out.summary, out.strengths[:3]
    for s in out.suggestions[:3]:
        if isinstance(s, dict) and s.get("title") and s.get("detail"):
            result["suggestions"].append({"priority": "AI suggestion", "title": str(s["title"])[:120], "detail": str(s["detail"])[:400], "evidence": None})
    result["llm"] = {"used": True, "reason": None}
