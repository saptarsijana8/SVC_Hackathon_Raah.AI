from datetime import date, timedelta

from app.ml import performance
from app.schemas.models import PerformanceIn
from tests.conftest import H


def series(subject, values, start=date(2026, 1, 5)):
    return [{"subject": subject, "percent": v, "date": (start + timedelta(days=14 * i)).isoformat()} for i, v in enumerate(values)]


def test_insufficient_data_is_explicit_not_fabricated():
    out = performance.predict(PerformanceIn(assessments=series("Maths", [70, 72, 74]), attendance_percent=90))
    assert out["status"] == "insufficient_data" and "estimate" not in out and out["needed"]["per_subject"] == 4


def test_rising_subject_is_detected_and_estimate_in_range():
    a = series("Maths", [60, 64, 68, 72, 76, 80]) + series("Physics", [70, 71, 70, 72, 71, 70]) + series("English", [85, 84, 86, 85, 87, 86])
    out = performance.predict(PerformanceIn(assessments=a, attendance_percent=92))
    assert out["status"] == "ok"
    maths = next(s for s in out["subjects"] if s["subject"] == "Maths")
    assert maths["trend"] == "improving" and maths["estimate"] > 76
    e = out["estimate"]
    assert 0 <= e["low"] <= e["point"] <= e["high"] <= 100
    assert out["evaluation"]["test_points"] == 9 and out["evaluation"]["reliability"] == "low"
    assert set(out["evaluation"]["mean_abs_error"]) == set(performance.MODELS)


def test_declining_and_weak_subject_flagged_with_recommendation():
    a = series("Maths", [85, 84, 86, 85, 86]) + series("Chemistry", [80, 74, 68, 60, 52]) + series("English", [75, 76, 75, 77, 76])
    out = performance.predict(PerformanceIn(assessments=a, attendance_percent=60))
    assert "Chemistry" in out["attention"]
    assert any("Chemistry" in r for r in out["recommendations"]) and any("Attendance" in r for r in out["recommendations"])


def test_deterministic_for_same_input():
    a = series("A", [60, 65, 70, 68, 75]) + series("B", [80, 78, 82, 79, 81])
    assert performance.predict(PerformanceIn(assessments=a)) == performance.predict(PerformanceIn(assessments=a))


def test_baseline_chosen_when_trend_models_do_not_help():
    a = series("A", [70, 80, 70, 80, 70, 80]) + series("B", [60, 70, 60, 70, 60, 70])
    out = performance.predict(PerformanceIn(assessments=a))
    assert out["evaluation"]["chosen_model"].endswith("baseline") or out["evaluation"]["beats_baselines"]


def test_endpoint_validation(client):
    r = client.post("/v1/performance/predict", json={"assessments": [{"subject": "M", "percent": 140, "date": "2026-01-01"}]}, headers=H)
    assert r.status_code == 422
    r = client.post("/v1/performance/predict", json={"assessments": [{"subject": "M", "percent": 50, "date": "not-a-date"}]}, headers=H)
    assert r.status_code == 422
