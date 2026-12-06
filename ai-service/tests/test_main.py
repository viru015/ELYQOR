"""Tests for the AI service (mock provider + API contracts)."""

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app

client = TestClient(app)
INTERNAL_KEY = "dev-internal-key-change-me"


def test_health():
    res = client.get("/health", headers={"X-Internal-Key": INTERNAL_KEY})
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.json()["mock"] is True
    assert res.json()["model"] == settings.model


def test_health_reports_nvidia_model_when_provider_is_nvidia(monkeypatch):
    """Health endpoint must report the actual NVIDIA model, not 'mock-model'."""
    import importlib

    import app.core.config

    monkeypatch.setenv("AI_PROVIDER", "nvidia")
    monkeypatch.setenv("NVIDIA_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b")
    importlib.reload(app.core.config)

    from app.core.config import settings
    from fastapi.testclient import TestClient

    import app.main

    importlib.reload(app.main)
    client = TestClient(app.main.app)

    res = client.get("/health", headers={"X-Internal-Key": INTERNAL_KEY})
    assert res.status_code == 200
    assert res.json()["provider"] == "nvidia"
    assert res.json()["model"] == "nvidia/nemotron-3.5-super-vl-120b-a12b"
    assert res.json()["mock"] is False


def test_questions_generate():
    res = client.post(
        "/ai/questions/generate",
        json={
            "job_role": "Software Engineer",
            "experience_level": "Mid",
            "difficulty": "Medium",
            "count": 3,
            "skills": ["Java", "SQL"],
        },
        headers={"X-Internal-Key": INTERNAL_KEY},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert len(data["questions"]) == 3
    for q in data["questions"]:
        assert q["question_text"]
        assert q["question_type"] in ("opening", "technical", "behavioral", "follow_up")
        assert isinstance(q["expected_focus"], list)


def test_questions_generate_default_count():
    res = client.post(
        "/ai/questions/generate",
        json={
            "job_role": "Product Manager",
            "experience_level": "Entry",
            "difficulty": "Easy",
        },
        headers={"X-Internal-Key": INTERNAL_KEY},
    )
    assert res.status_code == 200
    assert len(res.json()["questions"]) == 5


def test_answers_evaluate():
    res = client.post(
        "/ai/answers/evaluate",
        json={
            "question_text": "Tell me about yourself.",
            "answer_text": "I am a software engineer with experience in Java and Spring Boot.",
            "expected_focus": "communication",
            "job_role": "Software Engineer",
            "experience_level": "Mid",
        },
        headers={"X-Internal-Key": INTERNAL_KEY},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert 0 <= data["score"] <= 100
    assert set(data["criteria"].keys()) == {
        "correctness", "relevance", "completeness", "clarity", "practical_understanding",
    }
    assert all(0 <= v <= 5 for v in data["criteria"].values())
    assert isinstance(data["strengths"], list)
    assert isinstance(data["weaknesses"], list)
    assert isinstance(data["follow_up_recommended"], bool)


def test_followup_generate():
    res = client.post(
        "/ai/followup/generate",
        json={
            "question_text": "Tell me about yourself.",
            "answer_text": "I am a software engineer.",
            "evaluation_feedback": "Too brief.",
            "job_role": "Software Engineer",
            "experience_level": "Mid",
        },
        headers={"X-Internal-Key": INTERNAL_KEY},
    )
    assert res.status_code == 200
    assert res.json()["follow_up_question"]


def test_missing_internal_key_rejected():
    res = client.post(
        "/ai/questions/generate",
        json={"job_role": "X", "experience_level": "Y", "difficulty": "Z"},
    )
    assert res.status_code == 401


def test_wrong_internal_key_rejected():
    res = client.post(
        "/ai/questions/generate",
        json={"job_role": "X", "experience_level": "Y", "difficulty": "Z"},
        headers={"X-Internal-Key": "wrong"},
    )
    assert res.status_code == 401
