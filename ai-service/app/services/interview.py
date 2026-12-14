from __future__ import annotations

import re

from app.data.interview_bank import BANK
from app.schemas.models import EvaluateIn, LLMEval, LLMQuestions, QuestionsIn
from app.services import llm

LEVELS = {"Warm-up": (1, 2), "Standard": (1, 3), "Challenge me": (2, 3)}


def _concepts(entry) -> list[dict]:
    out = []
    for c in entry:
        if isinstance(c, dict):
            out.append({"label": str(c.get("label", "")), "keywords": [str(k).lower() for k in c.get("keywords", [])]})
        elif isinstance(c, (list, tuple)) and len(c) == 2:
            out.append({"label": c[0], "keywords": [k.lower() for k in c[1]]})
        else:
            out.append({"label": str(c), "keywords": []})
    return out


def questions(b: QuestionsIn) -> dict:
    lo, hi = LEVELS[b.difficulty]
    pool = sorted([q for q in BANK if q["kind"] == b.kind and lo <= q["level"] <= hi], key=lambda q: (q["level"], q["focus"]))
    source = "question_bank"
    if llm.get_provider() is not None:
        system = ("You write interview practice questions for students. Questions must be answerable by a student at the stated difficulty, specific to the role, "
                  "and must not ask for private information. Return JSON {\"questions\": [{\"text\", \"focus\", \"key_concepts\": [2-4 short concepts a good answer covers]}]}.")
        try:
            out = llm.complete_json(LLMQuestions, system, f"Interview type: {b.kind}\nTarget role: {llm.wrap_untrusted(b.target_role, 100)}\nDifficulty: {b.difficulty}\nCount: {b.count}", max_tokens=1400)
            qs = [{"text": q.text, "focus": q.focus, "key_concepts": [{"label": c, "keywords": []} for c in q.key_concepts]} for q in out.questions[: b.count]]
            if qs:
                return {"questions": qs, "source": "llm"}
        except (llm.LLMUnavailable, llm.LLMInvalidOutput):
            pass
    chosen = pool[: b.count]
    return {"questions": [{"text": q["text"], "focus": q["focus"], "key_concepts": _concepts(q["concepts"])} for q in chosen], "source": source}


STAR = {"situation": ["when", "during", "at the time", "situation", "project", "class", "team"], "task": ["task", "goal", "needed to", "had to", "responsible", "my role"],
        "action": ["i built", "i created", "i wrote", "i decided", "i implemented", "i worked", "i led", "i organised", "i organized", "i tried", "i designed", "i asked", "i started"],
        "result": ["result", "outcome", "as a result", "improved", "reduced", "increased", "learned", "learnt", "achieved", "finally", "so that"]}
CONNECTORS = ["first", "then", "because", "therefore", "so that", "however", "for example", "finally", "next", "which means", "in order to"]
FILLER = re.compile(r"\b(like|basically|actually|you know|kind of|sort of|umm?|literally)\b", re.I)


def _label(score: int) -> str:
    return "Strong" if score >= 80 else "Good" if score >= 65 else "Developing" if score >= 45 else "Needs work"


def evaluate(b: EvaluateIn) -> dict:
    ans = b.answer.strip()
    low = ans.lower()
    words = re.findall(r"[A-Za-z0-9'%.]+", ans)
    n = len(words)
    sentences = [s for s in re.split(r"[.!?\n]+", ans) if s.strip()]
    concepts = _concepts(b.key_concepts)

    lower_words = [w.lower() for w in words]
    unique_ratio = len(set(lower_words)) / max(1, n)
    stuffed = (n >= 10 and unique_ratio < 0.45) or (n >= 15 and len(sentences) < 2 and (n / max(1, len(sentences))) > 28)

    covered, missing = [], []
    for c in concepts:
        (covered if c["keywords"] and any(k in low for k in c["keywords"]) else missing).append(c["label"])
    if concepts and any(c["keywords"] for c in concepts):
        relevance = int(round(len(covered) / len(concepts) * 100))
        rel_basis = f"Covered {len(covered)} of {len(concepts)} expected ideas"
    else:  # LLM-generated questions carry no keywords: fall back to overlap with the question's own terms
        q_terms = {w for w in re.findall(r"[a-z]{4,}", b.question.lower())} - {"what", "about", "would", "your", "tell", "explain", "describe", "that", "this", "with", "have"}
        overlap = len({w for w in re.findall(r"[a-z]{4,}", low)} & q_terms) / max(1, len(q_terms))
        relevance = int(round(min(1.0, overlap * 2) * 100))
        rel_basis = f"Your answer reuses {round(overlap * 100)}% of the question's key terms (keyword-based estimate; ideas can't be checked automatically)"
        covered, missing = [], [c["label"] for c in concepts]
    if stuffed:
        relevance = min(relevance, 40)
        rel_basis += " (capped due to keyword repetition or lack of sentence structure)"

    behavioural = b.kind in ("Behavioural", "College admission") or (b.focus or "").lower() in ("project depth",)
    if behavioural:
        parts = [k for k, kws in STAR.items() if any(w in low for w in kws)]
        structure = int(round(len(parts) / 4 * 100))
        str_basis = "Story elements detected: " + (", ".join(parts) or "none") + " (situation, task, action, result)"
    else:
        hits = sum(1 for c in CONNECTORS if c in low)
        structure = int(round(min(1.0, hits / 3) * 100))
        str_basis = f"{hits} sequencing/reasoning phrases (first, then, because…) found; aim for at least 3"

    avg_len = n / max(1, len(sentences))
    length_ok = min(1.0, n / 50)
    sent_ok = 1.0 if 8 <= avg_len <= 28 else 0.6
    filler = len(FILLER.findall(ans)) / max(1, n)
    diversity_factor = 1.0 if unique_ratio >= 0.45 else max(0.25, unique_ratio / 0.55)
    clarity = int(round(100 * (0.5 * length_ok + 0.3 * sent_ok + 0.2 * (1 - min(1.0, filler * 10))) * diversity_factor))
    cl_basis = f"{n} words; average sentence {avg_len:.0f} words; filler words {round(filler * 100)}%"

    nums = len(re.findall(r"\d", ans))
    examples = sum(1 for w in ("for example", "e.g", "such as", "for instance") if w in low)
    specificity = int(round(min(1.0, (min(nums, 3) / 3) * 0.5 + (min(examples, 1)) * 0.3 + min(1.0, n / 120) * 0.2) * 100))
    sp_basis = f"{'numbers' if nums else 'no numbers'}; {examples} explicit example(s)"

    crit = [("Relevance", relevance, rel_basis, 0.35), ("Structure", structure, str_basis, 0.20), ("Clarity", clarity, cl_basis, 0.20), ("Specificity", specificity, sp_basis, 0.25)]
    score = int(round(sum(s * w for _, s, _, w in crit)))
    criteria = [{"name": n_, "score": s, "label": _label(s), "basis": bs, "weight": w} for n_, s, bs, w in crit]

    strengths = [f"{c['name']}: {c['basis']}" for c in criteria if c["score"] >= 75][:3]
    improvements = []
    for m in missing[:3]:
        improvements.append(f"Consider covering: {m}.")
    if structure < 60: improvements.append("Organise the answer in clear steps (for stories: situation, task, action, result).")
    if specificity < 60: improvements.append("Add one concrete example, and a number only if it is true (for example size, time saved, accuracy).")
    if clarity < 60 and n < 40: improvements.append("Say a bit more: aim for roughly 60–150 words.")
    outline = [f"Address: {m}" for m in missing[:3]] or ["Keep your structure and add one more concrete detail."]
    result = {"score": score, "label": _label(score), "criteria": criteria, "strengths": strengths, "covered": covered, "missing": missing, "improvements": improvements[:4],
              "answer_outline": outline, "summary": f"{_label(score)} answer. " + (strengths[0].split(":")[0] + " was your strongest area. " if strengths else "") + (f"Focus next on {min(criteria, key=lambda c: c['score'])['name'].lower()}."),
              "method": "rubric", "llm_used": False,
              "note": "Scores apply a fixed rubric (relevance 35%, structure 20%, clarity 20%, specificity 25%) to your wording. They are practice feedback, not a judgement of your ability."}
    _enrich(result, b, ans)
    return result


def _enrich(result: dict, b: EvaluateIn, ans: str) -> None:
    if llm.get_provider() is None:
        return
    system = ("You are a supportive interview coach for students. Give feedback ONLY on the answer provided; never invent facts about the student. "
              "Never change or restate numeric scores. Return JSON {\"summary\", \"strengths\": [..], \"improvements\": [..], \"answer_outline\": [..]}.")
    user = f"Role: {b.target_role}\nQuestion: {b.question}\nExpected ideas: {[c['label'] for c in _concepts(b.key_concepts)]}\nRubric findings: {[(c['name'], c['score']) for c in result['criteria']]}\nAnswer:\n{llm.wrap_untrusted(ans, 5000)}"
    try:
        out = llm.complete_json(LLMEval, system, user, max_tokens=800)
    except (llm.LLMUnavailable, llm.LLMInvalidOutput):
        return
    result.update(summary=out.summary, strengths=out.strengths or result["strengths"], improvements=out.improvements or result["improvements"],
                  answer_outline=out.answer_outline or result["answer_outline"], llm_used=True)
