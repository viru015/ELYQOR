"""Business services: question generation, answer evaluation, follow-ups."""

import json
import logging
from typing import Any

from app.core.config import settings
from app.providers import get_provider
from app.schemas import (
    AnswerEvaluationRequest,
    AnswerEvaluationResult,
    FollowUpRequest,
    FollowUpResult,
    QuestionGenerationRequest,
    QuestionGenerationResult,
)

log = logging.getLogger("ai-service")


async def generate_questions(job_role: str, experience_level: str, difficulty: str,
                             count: int, skills: list[str],
                             context: dict[str, Any]) -> dict[str, Any]:
    provider = get_provider()
    request = QuestionGenerationRequest(
        job_role=job_role,
        experience_level=experience_level,
        difficulty=difficulty,
        count=count,
        skills=skills or [],
        context=context or {},
    )
    result = await provider.generate_questions(request)
    return json.loads(result.model_dump_json())


async def evaluate_answer(question_text: str, answer_text: str, expected_focus: str,
                          job_role: str, experience_level: str) -> dict[str, Any]:
    provider = get_provider()
    result = await provider.evaluate_answer(
        question_text=question_text,
        answer_text=answer_text,
        expected_focus=expected_focus,
        job_role=job_role,
        experience_level=experience_level,
    )
    return json.loads(result.model_dump_json())


async def generate_follow_up(question_text: str, answer_text: str, evaluation_feedback: str,
                             job_role: str, experience_level: str) -> dict[str, Any]:
    provider = get_provider()
    request = FollowUpRequest(
        question_text=question_text,
        answer_text=answer_text,
        evaluation_feedback=evaluation_feedback,
        job_role=job_role,
        experience_level=experience_level,
    )
    result = await provider.generate_follow_up(request)
    return json.loads(result.model_dump_json())
