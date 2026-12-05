"""Abstract interface for LLM providers."""

from abc import ABC, abstractmethod
from typing import Any, List

from app.schemas import (
    AnswerEvaluationResult,
    FollowUpRequest,
    FollowUpResult,
    QuestionGenerationRequest,
    QuestionGenerationResult,
)


class AIProvider(ABC):
    """Every provider implements the same three capabilities."""

    @abstractmethod
    async def generate_questions(self, request: QuestionGenerationRequest) -> QuestionGenerationResult:
        ...

    @abstractmethod
    async def evaluate_answer(self, question_text: str, answer_text: str,
                              expected_focus: str, job_role: str,
                              experience_level: str) -> AnswerEvaluationResult:
        ...

    @abstractmethod
    async def generate_follow_up(self, request: FollowUpRequest) -> FollowUpResult:
        ...
