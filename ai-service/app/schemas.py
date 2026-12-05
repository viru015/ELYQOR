"""Pydantic schemas for AI service requests and responses."""

from typing import Any, List, Optional
from pydantic import BaseModel, Field, field_validator, model_validator


class QuestionGenerationRequest(BaseModel):
    job_role: str
    experience_level: str
    difficulty: str
    count: int = Field(default=8, ge=1, le=20)
    skills: List[str] = Field(default_factory=list)
    context: dict[str, Any] = Field(default_factory=dict)


class AnswerEvaluationRequest(BaseModel):
    question_text: str
    answer_text: str
    expected_focus: str = ""
    job_role: str = ""
    experience_level: str = ""


class FollowUpRequest(BaseModel):
    question_text: str
    answer_text: str
    evaluation_feedback: str = ""
    job_role: str = ""
    experience_level: str = ""


class CriterionScores(BaseModel):
    correctness: float = Field(ge=0, le=5)
    relevance: float = Field(ge=0, le=5)
    completeness: float = Field(ge=0, le=5)
    clarity: float = Field(ge=0, le=5)
    practical_understanding: float = Field(ge=0, le=5)


class AnswerEvaluationResult(BaseModel):
    score: float = Field(ge=0, le=100)
    criteria: CriterionScores
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    missing_concepts: List[str] = Field(default_factory=list)
    suggested_improvements: List[str] = Field(default_factory=list)
    better_explanation: str = ""
    follow_up_recommended: bool = False
    follow_up_question: Optional[str] = None

    @field_validator("score")
    @classmethod
    def clamp_score(cls, v: float) -> float:
        return max(0.0, min(100.0, v))

    @model_validator(mode="after")
    def derive_score_from_criteria(self) -> "AnswerEvaluationResult":
        if self.score == 0 and any(
            getattr(self.criteria, f) for f in (
                "correctness", "relevance", "completeness", "clarity", "practical_understanding",
            )
        ):
            avg = sum(
                getattr(self.criteria, f)
                for f in (
                    "correctness", "relevance", "completeness", "clarity", "practical_understanding",
                )
            ) / 5.0
            self.score = round(avg / 5.0 * 100.0, 2)
        return self


class GeneratedQuestion(BaseModel):
    question_text: str
    question_type: str = "opening"
    expected_focus: List[str] = Field(default_factory=list)
    ai_metadata: dict[str, Any] = Field(default_factory=dict)


class QuestionGenerationResult(BaseModel):
    questions: List[GeneratedQuestion]


class FollowUpResult(BaseModel):
    follow_up_question: str
    expected_focus: List[str] = Field(default_factory=list)
