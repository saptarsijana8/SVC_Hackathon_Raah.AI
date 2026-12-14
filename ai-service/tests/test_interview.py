from app.schemas.models import EvaluateIn
from app.services.interview import evaluate


def test_keyword_stuffing_scores_below_real_answer():
    concepts = ["hash table", "time complexity", "collision"]
    stuffed = EvaluateIn(
        target_role="Software Engineer",
        question="Explain how a hash table handles collisions and its time complexity.",
        kind="Technical",
        key_concepts=concepts,
        answer=" ".join(["hash table time complexity collision"] * 8),
    )
    real = EvaluateIn(
        target_role="Software Engineer",
        question="Explain how a hash table handles collisions and its time complexity.",
        kind="Technical",
        key_concepts=concepts,
        answer=(
            "First, a hash table maps keys to buckets using a hash function, giving O(1) average time complexity. "
            "Second, when two keys map to the same bucket, a collision occurs, which we resolve using chaining or open addressing. "
            "For example, in Python dicts open addressing keeps lookups fast even with 1000 items."
        ),
    )
    stuffed_res = evaluate(stuffed)
    real_res = evaluate(real)
    assert stuffed_res["score"] < real_res["score"]
    stuffed_rel = next(c["score"] for c in stuffed_res["criteria"] if c["name"] == "Relevance")
    assert stuffed_rel <= 40
