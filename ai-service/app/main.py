"""FastAPI application: AI service for MockMate."""

import logging
import time

from typing import Any

from fastapi import FastAPI, Header, HTTPException, Request, status

from app.core.config import settings
from app.services.interview import (
    evaluate_answer,
    generate_follow_up,
    generate_questions,
)
from app.services.self_hosted_voice import (
    check_self_hosted_health,
    run_opening_turn,
    run_speech_turn,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("ai-service")

app = FastAPI(title="MockMate AI Service", version="1.0.0-mvp")


def _require_internal_key(x_internal_key: str | None) -> None:
    if x_internal_key is None or x_internal_key != settings.internal_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing internal service key",
        )


@app.get("/health")
async def health(x_internal_key: str | None = Header(default=None)) -> dict[str, Any]:
    _require_internal_key(x_internal_key)
    return {
        "status": "ok",
        "provider": settings.provider,
        "model": settings.nvidia_model if settings.provider.lower() == "nvidia" else settings.model,
        "mock": settings.is_mock,
    }


@app.post("/ai/questions/generate")
async def questions_generate(request: Request, x_internal_key: str | None = Header(default=None)) -> dict:
    _require_internal_key(x_internal_key)
    body = await request.json()
    start = time.time()
    try:
        result = await generate_questions(
            job_role=str(body.get("job_role", "")),
            experience_level=str(body.get("experience_level", "")),
            difficulty=str(body.get("difficulty", "")),
            count=int(body.get("count", 8)),
            skills=list(body.get("skills", []) or []),
            context=dict(body.get("context", {}) or {}),
        )
        log.info("questions.generate role=%s count=%s ms=%.0f",
                 body.get("job_role"), body.get("count"), (time.time() - start) * 1000)
        return result
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001 - surface provider errors as HTTP errors
        log.exception("questions.generate failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/ai/answers/evaluate")
async def answers_evaluate(request: Request, x_internal_key: str | None = Header(default=None)) -> dict:
    _require_internal_key(x_internal_key)
    body = await request.json()
    start = time.time()
    try:
        result = await evaluate_answer(
            question_text=str(body.get("question_text", "")),
            answer_text=str(body.get("answer_text", "")),
            expected_focus=str(body.get("expected_focus", "")),
            job_role=str(body.get("job_role", "")),
            experience_level=str(body.get("experience_level", "")),
        )
        log.info("answers.evaluate ms=%.0f score=%s",
                 (time.time() - start) * 1000, result.get("score"))
        return result
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        log.exception("answers.evaluate failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/ai/followup/generate")
async def followup_generate(request: Request, x_internal_key: str | None = Header(default=None)) -> dict:
    _require_internal_key(x_internal_key)
    body = await request.json()
    try:
        result = await generate_follow_up(
            question_text=str(body.get("question_text", "")),
            answer_text=str(body.get("answer_text", "")),
            evaluation_feedback=str(body.get("evaluation_feedback", "")),
            job_role=str(body.get("job_role", "")),
            experience_level=str(body.get("experience_level", "")),
        )
        return result
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        log.exception("followup.generate failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.get("/ai/voice/self-hosted/health")
async def self_hosted_voice_health(x_internal_key: str | None = Header(default=None)) -> dict[str, Any]:
    _require_internal_key(x_internal_key)
    return await check_self_hosted_health()


@app.post("/ai/voice/self-hosted/open")
async def self_hosted_voice_open(request: Request, x_internal_key: str | None = Header(default=None)) -> dict[str, Any]:
    _require_internal_key(x_internal_key)
    body = await request.json()
    try:
        return await run_opening_turn(
            instructions=str(body.get("instructions", "")),
            prompt=str(body.get("prompt", "")),
        )
    except Exception as exc:  # noqa: BLE001
        log.exception("self_hosted_voice.open failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@app.post("/ai/voice/self-hosted/turn")
async def self_hosted_voice_turn(request: Request, x_internal_key: str | None = Header(default=None)) -> dict[str, Any]:
    _require_internal_key(x_internal_key)
    body = await request.json()
    try:
        return await run_speech_turn(
            audio_pcm16_base64=str(body.get("audio_pcm16_base64", "")),
            sample_rate=int(body.get("sample_rate", 16000)),
            instructions=str(body.get("instructions", "")),
            history=list(body.get("history", []) or []),
        )
    except Exception as exc:  # noqa: BLE001
        log.exception("self_hosted_voice.turn failed")
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
