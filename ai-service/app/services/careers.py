from __future__ import annotations

from app.data.careers import CAREERS
from app.schemas.models import CareerIn, LLMCareerNotes
from app.services import llm

STREAM_SUBJECTS = {
    "pcm": ["mathematics", "physics", "chemistry", "computer science"], "pcb": ["biology", "chemistry", "physics"],
    "commerce": ["accountancy", "economics", "business studies", "mathematics"], "arts": ["english", "history", "political science", "psychology", "art"],
}


def _stream_subjects(stream: str | None) -> list[str]:
    s = (stream or "").lower()
    if "pcm" in s: return STREAM_SUBJECTS["pcm"]
    if "pcb" in s: return STREAM_SUBJECTS["pcb"]
    if "commerce" in s: return STREAM_SUBJECTS["commerce"]
    if "art" in s or "human" in s: return STREAM_SUBJECTS["arts"]
    return []


def _norm(xs: list[str]) -> set[str]:
    return {x.strip().lower() for x in xs if x.strip()}


def recommend(b: CareerIn) -> dict:
    interests = _norm(b.interests) | _norm(b.domains)
    skills = _norm(b.skills)
    subjects = set(_stream_subjects(b.stream))
    goal_text = " ".join(b.goals).lower()
    has_input = bool(interests or skills or subjects or goal_text)
    scored = []
    for c in CAREERS:
        c_int, c_sk, c_sub = set(c["interests"]), set(c["skills"]), set(c["subjects"])
        i = len(interests & c_int) / max(1, min(len(c_int), 3)) if interests else 0.0
        s = len(skills & c_sk) / max(1, len(c_sk)) if skills else 0.0
        su = len(subjects & c_sub) / max(1, min(len(c_sub), 3)) if subjects else 0.0
        w = 1.0 if (b.work_style and b.work_style in c["work_styles"]) else (0.5 if b.work_style == "Flexible mix" else 0.0)
        g = 1.0 if goal_text and (c["name"].lower() in goal_text or any(r.lower() in goal_text for r in c["roles"])) else 0.0
        raw = 0.45 * min(i, 1) + 0.25 * min(s * 2, 1) + 0.15 * min(su, 1) + 0.10 * w + 0.05 * g
        reasons = []
        if interests & c_int: reasons.append("Your interests in " + ", ".join(sorted(interests & c_int)) + " line up with this path.")
        if skills & c_sk: reasons.append("You already show relevant skills: " + ", ".join(sorted(skills & c_sk)) + ".")
        if subjects & c_sub: reasons.append("Your stream covers subjects this path builds on: " + ", ".join(sorted(subjects & c_sub)) + ".")
        if w == 1.0: reasons.append(f"Your preferred {b.work_style.lower()} work style is common in this field.")
        if g: reasons.append("It matches a goal you listed.")
        scored.append((raw, c, reasons))
    scored.sort(key=lambda x: -x[0])
    recs = []
    for raw, c, reasons in scored[:5]:
        if has_input and raw <= 0:
            continue
        recs.append({
            "career_id": c["id"], "name": c["name"], "summary": c["summary"], "match": int(round(min(raw, 1) * 100)) if has_input else None,
            "reasons": reasons or ["Included as a broad option to explore."], "matched_skills": sorted(skills & set(c["skills"])),
            "skill_gaps": [s for s in c["skills"] if s not in skills][:5], "education_paths": c["education"], "roles": c["roles"],
            "next_steps": c["next_steps"], "learning_goal_id": c["goal_id"],
            "confidence_note": "An alignment score from your answers, not a prediction that this career will suit you.",
        })
    result = {"recommendations": recs, "method": "Weighted match: interests 45%, skills 25%, subjects 15%, work style 10%, goals 5%",
              "insufficient_input": not has_input, "llm": {"used": False, "reason": None}}
    if not has_input:
        result["message"] = "Tell us a little about your interests or skills to get tailored matches."
    _notes(result, b)
    return result


def _notes(result: dict, b: CareerIn) -> None:
    if llm.get_provider() is None or not result["recommendations"]:
        result["llm"]["reason"] = "No LLM provider configured; showing data-driven reasons only."
        return
    system = ("You write short, encouraging, honest notes for students about career options. Use ONLY the facts provided. "
              "Never promise outcomes or mention salaries. Return JSON: {\"notes\": [{\"career_id\": string, \"note\": string (max 2 sentences)}]}.")
    facts = {"student": b.model_dump(exclude_none=True), "options": [{"career_id": r["career_id"], "name": r["name"], "reasons": r["reasons"], "gaps": r["skill_gaps"]} for r in result["recommendations"]]}
    try:
        out = llm.complete_json(LLMCareerNotes, system, f"DATA: {facts}", max_tokens=700)
    except (llm.LLMUnavailable, llm.LLMInvalidOutput) as e:
        result["llm"]["reason"] = f"AI notes unavailable ({type(e).__name__})."
        return
    by_id = {n.get("career_id"): n.get("note") for n in out.notes if isinstance(n, dict)}
    for r in result["recommendations"]:
        if by_id.get(r["career_id"]):
            r["ai_note"] = str(by_id[r["career_id"]])[:400]
    result["llm"] = {"used": True, "reason": None}
