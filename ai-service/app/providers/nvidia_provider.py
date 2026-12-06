"""NVIDIA Nemotron LLM provider with retries, timeouts, and rate-limit handling.

Uses the NVIDIA API Catalog OpenAI-compatible chat completions endpoint.

All credentials are server-side only: NVIDIA_API_KEY is never sent to the frontend
and is never logged.

Configuration (environment variables):
    NVIDIA_API_KEY       - API key (required when AI_PROVIDER=nvidia)
    NVIDIA_BASE_URL      - API base URL (default: https://integrate.api.nvidia.com/v1)
    NVIDIA_MODEL         - Model identifier (default: nvidia/nemotron-3.5-super-120b-a12b)
    NVIDIA_REASONING_EFFORT - Reasoning mode: none, low, high (default: high)
    NVIDIA_MAX_TOKENS    - Max completion tokens (default: 4096; reasoning tokens count toward this)
    AI_TIMEOUT_SECONDS   - Request timeout (default: 30)
    AI_MAX_RETRIES       - Max retry attempts (default: 3)

Confirmed supported by NVIDIA Nemotron 3.5 models (per build.nvidia.com API reference):
    - response_format: {"type": "json_object"} is supported and recommended for structured output.
    - reasoning_effort: enum ["none", "low", "high"], default "high".
    - max_tokens: reasoning tokens count toward this budget.
"""

import json
import logging
from typing import Any, List

import httpx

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

log = logging.getLogger("ai-service")


class NVIDIAProvider(AIProvider):
    """NVIDIA Nemotron provider backed by the NVIDIA API Catalog.

    The NVIDIA API Catalog exposes an OpenAI-compatible chat completions
    endpoint at ``{base_url}/chat/completions``.  Authentication is via a
    Bearer token in the ``Authorization`` header.
    """

    def __init__(self) -> None:
        if not settings.nvidia_base_url or not settings.nvidia_api_key:
            raise RuntimeError(
                "NVIDIA provider requires NVIDIA_BASE_URL and NVIDIA_API_KEY"
            )
        self.client = httpx.AsyncClient(timeout=settings.timeout_seconds)
        self.api_key = settings.nvidia_api_key
        self.base_url = settings.nvidia_base_url.rstrip("/")
        self.model = settings.nvidia_model or "nvidia/nemotron-3.5-super-120b-a12b"
        self.reasoning_effort = settings.nvidia_reasoning_effort
        self.max_tokens = settings.nvidia_max_tokens

    async def _chat(
        self, messages: list[dict[str, str]], temperature: float
    ) -> str:
        last_error: Exception | None = None
        for attempt in range(settings.max_retries):
            try:
                resp = await self.client.post(
                    f"{self.base_url}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": self.model,
                        "messages": messages,
                        "temperature": temperature,
                        "max_tokens": self.max_tokens,
                        "reasoning_effort": self.reasoning_effort,
                        "response_format": {"type": "json_object"},
                    },
                )
                # 429 / 402 = rate limit or quota exhausted
                if resp.status_code == 429:
                    # Respect Retry-After header if provided; otherwise bounded retry
                    retry_after = resp.headers.get("Retry-After")
                    if retry_after is not None:
                        try:
                            delay = float(retry_after)
                        except ValueError:
                            delay = None
                        log.warning(
                            "NVIDIA rate limit exceeded on attempt %s; Retry-After: %s",
                            attempt + 1,
                            retry_after,
                        )
                    else:
                        delay = None
                        log.warning(
                            "NVIDIA rate limit exceeded on attempt %s (no Retry-After header)",
                            attempt + 1,
                        )
                    last_error = RuntimeError("NVIDIA rate limit exceeded")
                    if attempt < settings.max_retries - 1:
                        if delay is not None and delay > 0:
                            import asyncio

                            await asyncio.sleep(min(delay, 60.0))
                        continue
                    raise RuntimeError(
                        "NVIDIA API rate limit exceeded after retries"
                    ) from last_error
                if resp.status_code == 402:
                    log.warning("NVIDIA quota exhausted on attempt %s", attempt + 1)
                    raise RuntimeError("NVIDIA API quota exhausted")
                if resp.status_code >= 500:
                    log.warning(
                        "NVIDIA returned %s on attempt %s", resp.status_code, attempt + 1
                    )
                    last_error = RuntimeError(f"provider HTTP {resp.status_code}")
                    if attempt < settings.max_retries - 1:
                        continue
                    raise RuntimeError(
                        f"NVIDIA API request failed after {settings.max_retries} attempts"
                    ) from last_error
                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"]
            except (httpx.RequestError, httpx.HTTPStatusError, KeyError, json.JSONDecodeError) as exc:
                last_error = exc
                if attempt < settings.max_retries - 1:
                    continue
                raise RuntimeError(
                    f"NVIDIA API request failed after {settings.max_retries} attempts: {exc}"
                ) from exc
        raise RuntimeError(f"NVIDIA API request failed: {last_error}")

    def _parse_json(self, content: str) -> dict[str, Any]:
        try:
            return json.loads(content)
        except json.JSONDecodeError:
            start = content.find("{")
            end = content.rfind("}")
            if start != -1 and end != -1 and end > start:
                return json.loads(content[start : end + 1])
            raise

    async def generate_questions(
        self, request: QuestionGenerationRequest
    ) -> QuestionGenerationResult:
        system = (
            "You are an expert interview coach. Generate interview questions in JSON only. "
            "Return {\"questions\": [{...}]} where each question has question_text, "
            "question_type (opening/technical/behavioral/follow_up), expected_focus (list of strings), "
            "and ai_metadata (object). If context includes preferences.interviewFocus "
            "(e.g., technical, behavioral, hr, balanced, architecture) or target_role, tailor the question mix accordingly."
        )
        user = json.dumps(
            {
                "job_role": request.job_role,
                "experience_level": request.experience_level,
                "difficulty": request.difficulty,
                "count": request.count,
                "skills": request.skills,
                "context": request.context,
            },
            ensure_ascii=False,
        )
        content = await self._chat(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            temperature=0.7,
        )
        data = self._parse_json(content)
        questions = [
            {
                "question_text": q.get("question_text", ""),
                "question_type": q.get("question_type", "opening"),
                "expected_focus": q.get("expected_focus", []) or [],
                "ai_metadata": {
                    "provider": "nvidia",
                    "model": self.model,
                    **q.get("ai_metadata", {}),
                },
            }
            for q in data.get("questions", [])
        ]
        return QuestionGenerationResult(questions=questions)

    async def evaluate_answer(
        self, question_text: str, answer_text: str,
        expected_focus: str, job_role: str,
        experience_level: str,
    ) -> AnswerEvaluationResult:
        system = (
            "You are an expert interview evaluator. Evaluate the candidate's answer in JSON only. "
            "Return {\"score\": 0-100, \"criteria\": {correctness, relevance, completeness, clarity, "
            "practical_understanding (each 0-5)}, \"strengths\": [...], \"weaknesses\": [...], "
            "\"missing_concepts\": [...], \"suggested_improvements\": [...], \"better_explanation\": \"...\", "
            "\"follow_up_recommended\": bool, \"follow_up_question\": string|null}."
        )
        user = json.dumps(
            {
                "question": question_text,
                "answer": answer_text,
                "expected_focus": expected_focus,
                "job_role": job_role,
                "experience_level": experience_level,
            },
            ensure_ascii=False,
        )
        content = await self._chat(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            temperature=0.3,
        )
        data = self._parse_json(content)
        criteria = data.get("criteria", {})
        return AnswerEvaluationResult(
            score=float(data.get("score", 0) or 0),
            criteria=CriterionScores(
                correctness=float(criteria.get("correctness", 0) or 0),
                relevance=float(criteria.get("relevance", 0) or 0),
                completeness=float(criteria.get("completeness", 0) or 0),
                clarity=float(criteria.get("clarity", 0) or 0),
                practical_understanding=float(
                    criteria.get("practical_understanding", 0) or 0
                ),
            ),
            strengths=list(data.get("strengths", []) or []),
            weaknesses=list(data.get("weaknesses", []) or []),
            missing_concepts=list(data.get("missing_concepts", []) or []),
            suggested_improvements=list(data.get("suggested_improvements", []) or []),
            better_explanation=str(data.get("better_explanation", "") or ""),
            follow_up_recommended=bool(data.get("follow_up_recommended", False)),
            follow_up_question=data.get("follow_up_question"),
        )

    async def generate_follow_up(self, request: FollowUpRequest) -> FollowUpResult:
        system = (
            "Generate one relevant follow-up interview question in JSON only. "
            "Return {\"follow_up_question\": \"...\", \"expected_focus\": [...]}"
        )
        user = json.dumps(
            {
                "question": request.question_text,
                "answer": request.answer_text,
                "evaluation_feedback": request.evaluation_feedback,
                "job_role": request.job_role,
                "experience_level": request.experience_level,
            },
            ensure_ascii=False,
        )
        content = await self._chat(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            temperature=0.5,
        )
        data = self._parse_json(content)
        return FollowUpResult(
            follow_up_question=str(data.get("follow_up_question", "")),
            expected_focus=list(data.get("expected_focus", []) or []),
        )
