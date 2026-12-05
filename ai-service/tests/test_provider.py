"""Tests for settings and the mock provider."""

import asyncio

from app.core.config import settings
from app.providers.mock_provider import MockProvider, _role_family
from app.schemas import AnswerEvaluationResult, QuestionGenerationRequest, QuestionGenerationResult


def test_settings_defaults_to_mock():
    assert settings.provider == "mock"
    assert settings.is_mock is True


def test_role_family_detection():
    assert _role_family("Software Engineer") == "software"
    assert _role_family("Data Scientist") == "data"
    assert _role_family("Product Manager") == "product"
    assert _role_family("Accountant") == "default"


def test_mock_generate_questions_shape():
    provider = MockProvider()
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        result = loop.run_until_complete(
            provider.generate_questions(QuestionGenerationRequest(
                job_role="Software Engineer", experience_level="Mid", difficulty="Medium", count=4))
        )
    finally:
        loop.close()
    assert isinstance(result, QuestionGenerationResult)
    assert len(result.questions) == 4
    assert result.questions[0].question_type == "opening"


def test_mock_evaluate_answer_schema():
    provider = MockProvider()
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        result = loop.run_until_complete(
            provider.evaluate_answer("Q?", "A short answer.", "", "Software Engineer", "Mid")
        )
    finally:
        loop.close()
    assert isinstance(result, AnswerEvaluationResult)
    assert 0 <= result.score <= 100
    assert all(0 <= v <= 5 for v in result.criteria.model_dump().values())
    assert isinstance(result.follow_up_recommended, bool)
    # score derived from criteria when absent
    avg = sum(result.criteria.model_dump().values()) / 5
    assert abs(result.score - round(avg / 5 * 100, 2)) < 0.01
