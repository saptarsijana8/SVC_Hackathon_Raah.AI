from app.schemas.models import AdmissionProfile, AdmissionRecommendIn, Reference
from app.services import admission
from tests.conftest import H
from datetime import date


def ref(**kw):
    base = dict(id="r1", college_name="Test College", city="Pune", state="Maharashtra", course="B.Tech CSE", exam="JEE Main", closing_percentile=90.0,
                closing_year=2025, source_name="Official brochure", source_url="https://example.edu/brochure", verified=True)
    base.update(kw)
    return Reference(**base)


def test_eligible_when_at_or_above_closing():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=94.2), ref())
    assert m["status"] == "ELIGIBLE" and m["fit_estimate"] > 70


def test_potential_when_slightly_below():
    assert admission.classify(AdmissionProfile(exam="JEE Main", score=88.0), ref())["status"] == "POTENTIAL"


def test_not_established_when_far_below_and_never_says_not_eligible():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=70), ref())
    assert m["status"] == "UNLIKELY" and "not eligible" not in " ".join(m["reasons"]).lower()


def test_unverified_cutoff_cannot_confirm_eligibility_or_fit():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=99), ref(verified=False))
    assert m["status"] == "INSUFFICIENT_DATA" and m["fit_estimate"] is None
    assert "not been verified" in " ".join(m["reasons"])


def test_no_cutoff_data_is_not_invented():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=99), ref(closing_percentile=None, closing_year=None))
    assert m["status"] == "INSUFFICIENT_DATA" and m["fit_estimate"] is None


def test_missing_cutoff_year_cannot_confirm_eligibility():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=99), ref(closing_year=None))
    assert m["status"] == "INSUFFICIENT_DATA" and m["fit_estimate"] is None


def test_outdated_cutoff_cannot_confirm_eligibility():
    old_year = date.today().year - admission.MAX_CUTOFF_AGE_YEARS - 1
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=99), ref(closing_year=old_year))
    assert m["status"] == "INSUFFICIENT_DATA" and m["fit_estimate"] is None


def test_exam_mismatch_not_compared():
    m = admission.classify(AdmissionProfile(exam="MHT-CET", score=99), ref())
    assert m["status"] == "INSUFFICIENT_DATA" and "cannot be compared" in m["reasons"][0]


def test_pcm_minimum_downgrades():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=99, pcm_percent=40), ref(min_pcm_percent=75))
    assert m["status"] == "UNLIKELY"


def test_unverified_pcm_minimum_does_not_affect_classification():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=99, pcm_percent=40), ref(min_pcm_percent=75, verified=False))
    assert m["status"] == "INSUFFICIENT_DATA"


def test_budget_flag_and_sources_always_present():
    m = admission.classify(AdmissionProfile(exam="JEE Main", score=95, budget_max_inr=100000), ref(annual_fee_inr=250000))
    assert "over_budget" in m["flags"] and m["source"]["url"].startswith("https://")


def test_ranking_and_endpoint(client):
    refs = [ref(id="a", college_name="A", closing_percentile=99), ref(id="b", college_name="B", closing_percentile=80)]
    body = {"profile": {"exam": "JEE Main", "score": 90}, "references": [r.model_dump() for r in refs]}
    out = client.post("/v1/admission/recommend", json=body, headers=H).json()
    assert [m["reference_id"] for m in out["matches"]] == ["b", "a"] and out["llm_used"] is False and out["disclaimer"]


def test_chat_without_references_refuses_to_guess(client):
    out = client.post("/v1/admission/chat", json={"message": "What is the cutoff for XYZ?", "profile": {}, "references": []}, headers=H).json()
    assert "won't guess" in out["answer"] and out["sources"]


def test_chat_fallback_lists_reference_facts_with_sources(client):
    out = client.post("/v1/admission/chat", json={"message": "Tell me about Test College", "profile": {}, "references": [ref().model_dump()]}, headers=H).json()
    assert "Test College" in out["answer"] and out["sources"][0]["url"] and out["llm_used"] is False
