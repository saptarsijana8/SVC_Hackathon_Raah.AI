from __future__ import annotations

import re

from app.data.learning import GOALS, M
from app.schemas.models import LearningIn


class UnknownGoal(ValueError):
    pass


def goals() -> list[dict]:
    return [{"id": k, "name": g["name"], "summary": g["summary"], "steps": len(g["path"])} for k, g in GOALS.items()]


def resolve_goal(text: str) -> str:
    t = re.sub(r"[^a-z0-9 ]", " ", text.lower()).strip()
    for k, g in GOALS.items():
        if t == k.replace("-", " ") or t == g["name"].lower().replace("/", " ").replace("  ", " "):
            return k
    tokens = set(t.split())
    best, score = None, 0
    for k, g in GOALS.items():
        gt = set(re.sub(r"[^a-z0-9 ]", " ", g["name"].lower()).split()) | set(k.split("-"))
        s = len(tokens & gt - {"engineer", "developer", "web"}) + (2 if k.replace("-", " ") in t else 0)
        if s > score:
            best, score = k, s
    if not best:
        raise UnknownGoal("We don't have a curated roadmap for “" + text + "” yet. Available goals: " + ", ".join(g["name"] for g in GOALS.values()))
    return best


LEVEL_FACTOR = {"just exploring": 1.0, "beginner": 1.0, "comfortable": 0.8, "advanced": 0.6}


def generate(b: LearningIn) -> dict:
    gid = resolve_goal(b.career_goal)
    goal = GOALS[gid]
    known = {s.strip().lower() for s in b.current_skills}
    factor = LEVEL_FACTOR.get((b.experience_level or "").lower(), 1.0)
    modules, covered = [], []
    for mid in goal["path"]:
        m = M[mid]
        if set(m["skills"]) <= known:
            covered.append(m["title"])
            continue
        modules.append((mid, m))
    if not modules:  # never return an empty roadmap: keep the final capstone-level step
        mid = goal["path"][-1]
        modules = [(mid, M[mid])]
    out = []
    for mid, m in modules:
        pre = M[m["prereq"]]["title"] if m["prereq"] and any(m["prereq"] == x[0] for x in modules) else None
        out.append({"id": mid, "title": m["title"], "level": m["level"], "estimated_hours": max(2, round(m["hours"] * factor)), "prerequisite": pre,
                    "objectives": m["objectives"], "exercises": m["exercises"], "project": m["project"], "resources": m["resources"]})
    total = sum(x["estimated_hours"] for x in out)
    weeks = -(-total // b.weekly_hours)
    return {"career_goal": goal["name"], "goal_id": gid, "title": f"{goal['name']} roadmap", "summary": f"{len(out)} steps, about {total} hours. At {b.weekly_hours} hours a week that is roughly {weeks} weeks.",
            "modules": out, "skills_already_covered": covered, "total_hours": total,
            "notes": ["Hours are planning estimates and vary by person.", "Resources link to official landing pages; availability can change, so check them before relying on them."]}
