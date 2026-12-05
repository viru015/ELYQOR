"""Mock (deterministic) LLM provider for local development and tests.

Never mistakes itself for a real AI provider: every response is clearly tagged
with provider="mock" so the backend and frontend can label feedback accordingly.
"""

from typing import Any, List

from app.core.config import settings
from app.providers.base import AIProvider
from app.schemas import (
    AnswerEvaluationResult,
    CriterionScores,
    FollowUpRequest,
    FollowUpResult,
    QuestionGenerationRequest,
    QuestionGenerationResult,
)


# Deterministic question templates keyed by role family. The mock provider picks
# templates based on keywords in the job role so results vary sensibly.
_TEMPLATES: dict[str, List[str]] = {
    "software": [
        "Walk me through a project you are most proud of. What was your role, and which technical decisions did you make?",
        "How do you approach debugging a production issue when the root cause is unclear?",
        "Explain the difference between REST and GraphQL. When would you choose one over the other?",
        "Describe a time you disagreed with a teammate about technical direction. How did you resolve it?",
        "How do you ensure the code you write is maintainable and testable?",
    ],
    "data": [
        "How would you handle missing or corrupted values in a large dataset?",
        "Walk me through how you would evaluate the performance of a machine-learning model.",
        "Describe a SQL query optimization you have performed. What was the impact?",
        "How do you communicate data insights to non-technical stakeholders?",
        "What steps do you take to validate the quality of a data pipeline?",
    ],
    "product": [
        "How do you prioritize features on a product roadmap?",
        "Describe a time you launched a feature that did not meet its success metrics. What did you learn?",
        "How do you gather and incorporate user feedback into product decisions?",
        "Tell me about a time you said 'no' to a stakeholder request. How did you handle it?",
        "How do you define success for a new product feature?",
    ],
    "default": [
        "Tell me about yourself and what attracted you to this role.",
        "Describe a challenging situation at work and how you handled it.",
        "What are your greatest strengths, and how do they help you in this role?",
        "Where do you see yourself in three years?",
        "Why should we hire you over other candidates?",
    ],
}


def _role_family(job_role: str) -> str:
    role = (job_role or "").lower()
    if any(k in role for k in ("software", "engineer", "developer", "web", "full stack", "frontend", "backend", "devops")):
        return "software"
    if any(k in role for k in ("data", "analyst", "scientist", "ml ", "machine learning")):
        return "data"
    if any(k in role for k in ("product", "pm ", "product manager")):
        return "product"
    return "default"


class MockProvider(AIProvider):
    async def generate_questions(self, request: QuestionGenerationRequest) -> QuestionGenerationResult:
        family = _role_family(request.job_role)
        templates = _TEMPLATES[family]
        count = max(1, min(request.count, len(templates)))
        questions = []
        for i in range(count):
            questions.append({
                "question_text": templates[i],
                "question_type": "opening" if i == 0 else ("technical" if family != "default" else "behavioral"),
                "expected_focus": [request.job_role, request.experience_level],
                "ai_metadata": {"provider": "mock", "model": settings.model, "index": i},
            })
        return QuestionGenerationResult(questions=questions)

    async def evaluate_answer(self, question_text: str, answer_text: str,
                              expected_focus: str, job_role: str,
                              experience_level: str) -> AnswerEvaluationResult:
        # Deterministic but answer-aware scoring: longer, substantive answers score higher.
        length = len((answer_text or "").strip())
        base = min(5.0, max(1.0, 2.5 + length / 120.0))
        scores = CriterionScores(
            correctness=round(base, 1),
            relevance=round(base + 0.2, 1),
            completeness=round(base - 0.2, 1),
            clarity=round(base, 1),
            practical_understanding=round(base + 0.1, 1),
        )
        strengths = ["Provided a structured response", "Addressed the question directly"]
        weaknesses = ["Could include more concrete examples", "Depth could be expanded"]
        missing = ["Specific metrics or outcomes"]
        follow_up = length < 80
        return AnswerEvaluationResult(
            score=0.0,  # derived from criteria by validator
            criteria=scores,
            strengths=strengths,
            weaknesses=weaknesses,
            missing_concepts=missing,
            suggested_improvements=[
                "Add a concrete example from your experience",
                "Quantify results where possible",
            ],
            better_explanation=(
                "A strong answer would describe the situation, your specific actions, "
                "and the measurable outcome (the STAR method)."
            ),
            follow_up_recommended=follow_up,
            follow_up_question=(
                "Can you share a specific example with metrics that shows the outcome?"
                if follow_up else None
            ),
        )

    async def generate_follow_up(self, request: FollowUpRequest) -> FollowUpResult:
        return FollowUpResult(
            follow_up_question=(
                "Can you elaborate on that with a specific example, including what you "
                "personally did and the measurable outcome?"
            ),
            expected_focus=[request.job_role, request.experience_level],
        )
