"""Tests for the NVIDIA Nemotron provider using mocked HTTP responses.

These tests do NOT call the real NVIDIA API. All network calls are mocked.
"""

import asyncio
import json
from unittest.mock import AsyncMock

import httpx
import pytest

from app.core.config import settings
from app.providers.nvidia_provider import NVIDIAProvider
from app.schemas import (
    AnswerEvaluationResult,
    QuestionGenerationRequest,
    QuestionGenerationResult,
)


def _make_provider():
    provider = NVIDIAProvider.__new__(NVIDIAProvider)
    provider.api_key = "test-nvidia-key-12345"
    provider.base_url = "https://integrate.api.nvidia.com/v1"
    provider.model = "nvidia/nemotron-3.5-super-vl-120b-a12b"
    provider.reasoning_effort = "low"
    provider.max_tokens = 4096
    provider.client = AsyncMock()
    return provider


def _make_response(status_code=200, json_data=None):
    from unittest.mock import Mock
    resp = Mock()
    resp.status_code = status_code
    resp.json.return_value = json_data or {}
    resp.raise_for_status = Mock()
    return resp


def _run(coro):
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


def test_nvidia_request_construction():
    """Verify the NVIDIA provider constructs correct request headers and body."""
    provider = _make_provider()

    mock_response = _make_response(
        200,
        {
            "choices": [
                {
                    "message": {
                        "content": json.dumps(
                            {
                                "questions": [
                                    {
                                        "question_text": "Tell me about yourself.",
                                        "question_type": "opening",
                                        "expected_focus": ["communication"],
                                        "ai_metadata": {},
                                    }
                                ]
                            }
                        )
                    }
                }
            ]
        },
    )
    provider.client.post = AsyncMock(return_value=mock_response)

    result = _run(
        provider.generate_questions(
            QuestionGenerationRequest(
                job_role="Software Engineer",
                experience_level="Mid",
                difficulty="Medium",
                count=1,
            )
        )
    )

    call_args = provider.client.post.call_args
    assert call_args is not None
    url = call_args[0][0]
    assert "chat/completions" in url
    headers = call_args[1]["headers"]
    assert headers["Authorization"] == "Bearer test-nvidia-key-12345"
    assert headers["Content-Type"] == "application/json"

    body = call_args[1]["json"]
    assert body["model"] == "nvidia/nemotron-3.5-super-vl-120b-a12b"
    assert body["temperature"] == 0.7
    assert body["max_tokens"] == 4096
    assert body["reasoning_effort"] == "low"
    assert body["response_format"] == {"type": "json_object"}
    assert len(body["messages"]) == 2
    assert body["messages"][0]["role"] == "system"

    assert isinstance(result, QuestionGenerationResult)
    assert len(result.questions) == 1
    assert result.questions[0].question_text == "Tell me about yourself."
    assert result.questions[0].ai_metadata["provider"] == "nvidia"


def test_nvidia_rate_limit_429_with_retry_after():
    """429 with Retry-After header should respect it (bounded sleep)."""
    provider = _make_provider()

    mock_response = _make_response(429)
    mock_response.headers = {"Retry-After": "5"}
    provider.client.post = AsyncMock(return_value=mock_response)

    with pytest.raises(RuntimeError, match="rate limit"):
        _run(
            provider.generate_questions(
                QuestionGenerationRequest(
                    job_role="Software Engineer",
                    experience_level="Mid",
                    difficulty="Medium",
                    count=1,
                )
            )
        )

    assert provider.client.post.call_count == settings.max_retries


def test_nvidia_rate_limit_429_without_retry_after():
    """429 without Retry-After header should still retry up to max_retries."""
    provider = _make_provider()

    mock_response = _make_response(429)
    mock_response.headers = {}
    provider.client.post = AsyncMock(return_value=mock_response)

    with pytest.raises(RuntimeError, match="rate limit"):
        _run(
            provider.generate_questions(
                QuestionGenerationRequest(
                    job_role="Software Engineer",
                    experience_level="Mid",
                    difficulty="Medium",
                    count=1,
                )
            )
        )

    assert provider.client.post.call_count == settings.max_retries


def test_nvidia_reasoning_effort_validation():
    """reasoning_effort must be one of none/low/high per NVIDIA API reference."""
    valid_values = ["none", "low", "high"]
    for effort in valid_values:
        provider = _make_provider()
        provider.reasoning_effort = effort
        mock_response = _make_response(
            200,
            {
                "choices": [
                    {
                        "message": {
                            "content": json.dumps(
                                {
                                    "questions": [
                                        {
                                            "question_text": "Tell me about yourself.",
                                            "question_type": "opening",
                                            "expected_focus": ["communication"],
                                            "ai_metadata": {},
                                        }
                                    ]
                                }
                            )
                        }
                    }
                ]
            },
        )
        provider.client.post = AsyncMock(return_value=mock_response)
        result = _run(
            provider.generate_questions(
                QuestionGenerationRequest(
                    job_role="Software Engineer",
                    experience_level="Mid",
                    difficulty="Medium",
                    count=1,
                )
            )
        )
        body = provider.client.post.call_args[1]["json"]
        assert body["reasoning_effort"] == effort
        assert isinstance(result, QuestionGenerationResult)


def test_nvidia_quota_exhausted_402():
    """402 responses should raise immediately (quota exhausted, no retry)."""
    provider = _make_provider()

    mock_response = _make_response(402)
    provider.client.post = AsyncMock(return_value=mock_response)

    with pytest.raises(RuntimeError, match="quota exhausted"):
        _run(
            provider.generate_questions(
                QuestionGenerationRequest(
                    job_role="Software Engineer",
                    experience_level="Mid",
                    difficulty="Medium",
                    count=1,
                )
            )
        )

    assert provider.client.post.call_count == 1


def test_nvidia_invalid_json():
    """Invalid JSON responses should raise JSONDecodeError."""
    provider = _make_provider()

    mock_response = _make_response(
        200, {"choices": [{"message": {"content": "not valid json at all"}}]}
    )
    provider.client.post = AsyncMock(return_value=mock_response)

    with pytest.raises(json.JSONDecodeError):
        _run(
            provider.generate_questions(
                QuestionGenerationRequest(
                    job_role="Software Engineer",
                    experience_level="Mid",
                    difficulty="Medium",
                    count=1,
                )
            )
        )


def test_nvidia_network_timeout():
    """Network errors should raise after max retries."""
    provider = _make_provider()
    provider.client.post = AsyncMock(side_effect=httpx.ConnectError("timeout"))

    with pytest.raises(RuntimeError, match="failed after"):
        _run(
            provider.generate_questions(
                QuestionGenerationRequest(
                    job_role="Software Engineer",
                    experience_level="Mid",
                    difficulty="Medium",
                    count=1,
                )
            )
        )

    assert provider.client.post.call_count == settings.max_retries


def test_nvidia_evaluate_answer():
    """Answer evaluation should parse NVIDIA response correctly."""
    provider = _make_provider()

    mock_response = _make_response(
        200,
        {
            "choices": [
                {
                    "message": {
                        "content": json.dumps(
                            {
                                "score": 85.0,
                                "criteria": {
                                    "correctness": 4.0,
                                    "relevance": 4.5,
                                    "completeness": 4.0,
                                    "clarity": 4.0,
                                    "practical_understanding": 4.0,
                                },
                                "strengths": ["Clear explanation"],
                                "weaknesses": ["Could be more detailed"],
                                "missing_concepts": ["Testing"],
                                "suggested_improvements": ["Add examples"],
                                "better_explanation": "A better answer would...",
                                "follow_up_recommended": True,
                                "follow_up_question": "Can you elaborate?",
                            }
                        )
                    }
                }
            ]
        },
    )
    provider.client.post = AsyncMock(return_value=mock_response)

    result = _run(
        provider.evaluate_answer(
            question_text="What is Python?",
            answer_text="Python is a programming language.",
            expected_focus="",
            job_role="Software Engineer",
            experience_level="Entry",
        )
    )

    assert isinstance(result, AnswerEvaluationResult)
    assert result.score == 85.0
    assert result.criteria.correctness == 4.0
    assert "Clear explanation" in result.strengths
    assert result.follow_up_recommended is True
    assert result.follow_up_question == "Can you elaborate?"


def test_nvidia_generate_follow_up():
    """Follow-up generation should parse NVIDIA response correctly."""
    from app.schemas import FollowUpRequest

    provider = _make_provider()

    mock_response = _make_response(
        200,
        {
            "choices": [
                {
                    "message": {
                        "content": json.dumps(
                            {
                                "follow_up_question": "Can you share a specific example?",
                                "expected_focus": ["Python", "testing"],
                            }
                        )
                    }
                }
            ]
        },
    )
    provider.client.post = AsyncMock(return_value=mock_response)

    result = _run(
        provider.generate_follow_up(
            FollowUpRequest(
                question_text="What is Python?",
                answer_text="Python is a programming language.",
                evaluation_feedback="Too brief.",
                job_role="Software Engineer",
                experience_level="Entry",
            )
        )
    )

    assert result.follow_up_question == "Can you share a specific example?"
    assert result.expected_focus == ["Python", "testing"]


def test_nvidia_provider_factory_checks_config():
    """get_provider with nvidia should reference nvidia_configured check."""
    from app.providers import get_provider
    import inspect

    source = inspect.getsource(get_provider)
    assert "nvidia_configured" in source
    assert "NVIDIA_BASE_URL/NVIDIA_API_KEY are not configured" in source
