from tests.conftest import H


def test_health_is_public(client):
    assert client.get("/health").json()["status"] == "ok"


def test_rejects_missing_or_wrong_token(client):
    assert client.post("/v1/careers/recommend", json={}).status_code == 401
    assert client.post("/v1/careers/recommend", json={}, headers={"X-Internal-Token": "wrong"}).status_code == 401


def test_no_public_docs(client):
    assert client.get("/docs").status_code == 404 and client.get("/openapi.json").status_code == 404


def test_input_validation(client):
    r = client.post("/v1/learning/generate", json={"career_goal": "x", "weekly_hours": 99}, headers=H)
    assert r.status_code == 422
