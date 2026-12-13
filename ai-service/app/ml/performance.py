"""Student performance estimate.

Approach: for each subject with enough history, fit simple trend models on the student's own assessment series and pick the
best by walk-forward evaluation (train on the first k assessments, predict assessment k+1). Candidates are two baselines
(mean, last value) and two scikit-learn regressors (LinearRegression, Ridge). If no regressor beats the baselines the baseline
is used and that is reported. The estimate range is the pooled walk-forward error, so the width reflects real uncertainty.
"""
from __future__ import annotations

import warnings
from collections import defaultdict

import numpy as np
import sklearn
from sklearn.linear_model import LinearRegression, Ridge

from app.schemas.models import PerformanceIn

MIN_POINTS_PER_SUBJECT = 4
MIN_SUBJECTS = 2
MIN_TOTAL = 8
MIN_RANGE = 2.0


def _predict(name: str, y: np.ndarray, x_new: int) -> float:
    n = len(y)
    if name == "mean_baseline":
        return float(y.mean())
    if name == "last_value_baseline":
        return float(y[-1])
    X = np.arange(n).reshape(-1, 1)
    model = LinearRegression() if name == "linear_trend" else Ridge(alpha=1.0)
    model.fit(X, y)
    return float(model.predict(np.array([[x_new]]))[0])


MODELS = ["mean_baseline", "last_value_baseline", "linear_trend", "ridge_trend"]


def _walk_forward(series: dict[str, np.ndarray]) -> dict[str, list[float]]:
    errs: dict[str, list[float]] = {m: [] for m in MODELS}
    for y in series.values():
        for k in range(3, len(y)):
            for m in MODELS:
                errs[m].append(abs(float(np.clip(_predict(m, y[:k], k), 0, 100)) - float(y[k])))
    return errs


def _slope(y: np.ndarray) -> float:
    return float(LinearRegression().fit(np.arange(len(y)).reshape(-1, 1), y).coef_[0])


def predict(body: PerformanceIn) -> dict:
    by: dict[str, list[tuple[str, float]]] = defaultdict(list)
    for a in body.assessments:
        by[a.subject.strip()].append((a.date, a.percent))
    series = {s: np.array([p for _, p in sorted(v)], dtype=float) for s, v in by.items()}
    eligible = {s: y for s, y in series.items() if len(y) >= MIN_POINTS_PER_SUBJECT}
    total = len(body.assessments)

    if total < MIN_TOTAL or len(eligible) < MIN_SUBJECTS:
        return {"status": "insufficient_data", "message": (
            f"We need at least {MIN_SUBJECTS} subjects with {MIN_POINTS_PER_SUBJECT}+ recorded assessments each (and {MIN_TOTAL}+ in total) to give a reliable estimate. "
            f"Currently: {total} assessments, {len(eligible)} subject(s) with enough history. Your teacher can add more as assessments happen."),
            "needed": {"subjects": MIN_SUBJECTS, "per_subject": MIN_POINTS_PER_SUBJECT, "total": MIN_TOTAL}, "have": {"subjects": len(eligible), "total": total},
            "recommendations": []}

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        errs = _walk_forward(eligible)
        mae = {m: float(np.mean(e)) for m, e in errs.items()}
        n_test = len(errs["mean_baseline"])
        best_baseline = min(("mean_baseline", "last_value_baseline"), key=lambda m: mae[m])
        best_reg = min(("linear_trend", "ridge_trend"), key=lambda m: mae[m])
        chosen = best_reg if mae[best_reg] < mae[best_baseline] else best_baseline
        err = max(MIN_RANGE, mae[chosen])

        subjects = []
        for s, y in sorted(series.items()):
            enough = len(y) >= MIN_POINTS_PER_SUBJECT
            slope = _slope(y) if len(y) >= 3 else 0.0
            nxt = float(np.clip(_predict(chosen, y, len(y)), 0, 100)) if enough else None
            subjects.append({"subject": s, "assessments": len(y), "average": round(float(y.mean()), 1), "latest": round(float(y[-1]), 1),
                             "trend": "improving" if slope > 1.0 else "declining" if slope < -1.0 else "steady", "slope_per_assessment": round(slope, 2),
                             "variability": round(float(y.std()), 1), "estimate": round(nxt, 1) if nxt is not None else None})

    est = [s["estimate"] for s in subjects if s["estimate"] is not None]
    point = float(np.mean(est))
    overall_avg = float(np.mean([s["average"] for s in subjects]))
    att = body.attendance_percent

    attention = [s["subject"] for s in subjects if s["average"] < overall_avg - 8 or s["trend"] == "declining" or s["latest"] < 60]
    strengths = [s["subject"] for s in sorted(subjects, key=lambda s: -s["average"]) if s["average"] >= overall_avg + 3][:3]
    factors = []
    for s in subjects:
        if s["subject"] in strengths[:1]:
            factors.append(f"{s['subject']} is your most consistent strong subject (average {s['average']}%).")
    if att is not None:
        factors.append(f"Attendance is {att:g}%" + (" and may be affecting results." if att < 75 else ", which supports steady progress." if att >= 90 else "."))
    for sname in attention[:2]:
        s = next(x for x in subjects if x["subject"] == sname)
        factors.append(f"{sname} may need review (average {s['average']}%, trend {s['trend']}).")

    recs = []
    for sname in attention[:3]:
        s = next(x for x in subjects if x["subject"] == sname)
        recs.append(f"{sname}: your recent scores average {s['average']}% (overall {round(overall_avg, 1)}%). Try two short review sessions a week on the topics from your lowest assessment, and ask your teacher which topics to prioritise.")
    if att is not None and att < 75:
        recs.append("Attendance is below 75%. Catching up on missed lessons may help more than extra practice.")
    if not recs:
        recs.append("Your results look steady. Keep your current routine and revisit your weakest topic each week.")

    reliability = "low" if n_test < 10 else "moderate"
    return {
        "status": "ok",
        "estimate": {"point": round(point, 1), "low": round(max(0.0, point - err), 1), "high": round(min(100.0, point + err), 1),
                     "label": "An estimate of your next assessment average, not a guaranteed result."},
        "subjects": subjects, "strengths": strengths, "attention": attention, "factors": factors, "recommendations": recs,
        "evaluation": {"method": "walk-forward validation on this student's own history", "test_points": n_test,
                       "mean_abs_error": {m: round(v, 2) for m, v in mae.items()}, "chosen_model": chosen, "beats_baselines": chosen in ("linear_trend", "ridge_trend"),
                       "reliability": reliability,
                       "note": ("Based on a small amount of history, so treat the range as rough." if reliability == "low" else "Range reflects error observed on earlier assessments.")},
        "model": {"library": "scikit-learn", "version": sklearn.__version__, "candidates": MODELS},
        "disclaimer": "Estimates use only recorded marks and attendance. Exam conditions, health and circumstances cannot be captured.",
    }
