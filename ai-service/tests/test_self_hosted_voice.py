from __future__ import annotations

import base64
import dataclasses
import io
import wave
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services import self_hosted_voice

INTERNAL_KEY = "dev-internal-key-change-me"


def _make_wav_bytes(pcm: bytes, sample_rate: int = 22050) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm)
    return buf.getvalue()


def test_health_endpoint_disabled_by_default(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        self_hosted_voice,
        "settings",
        dataclasses.replace(settings, self_hosted_voice_enabled=False),
    )
    client = TestClient(app)
    resp = client.get(
        "/ai/voice/self-hosted/health",
        headers={"X-Internal-Key": INTERNAL_KEY},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["available"] is False
    assert body["enabled"] is False
    assert "disabled" in body["reason"].lower()


@pytest.mark.asyncio
async def test_health_enabled_but_missing_components_reports_unavailable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        self_hosted_voice,
        "settings",
        dataclasses.replace(
            settings,
            self_hosted_voice_enabled=True,
            local_stt_url="",
            local_tts_url="",
            local_tts_model_path="",
            local_llm_url="http://127.0.0.1:59999",
        ),
    )

    with (
        patch("app.services.self_hosted_voice.importlib.util.find_spec", return_value=None),
        patch("app.services.self_hosted_voice.shutil.which", return_value=None),
    ):
        health = await self_hosted_voice.check_self_hosted_health()

    assert health["enabled"] is True
    assert health["available"] is False
    assert health["stt"]["ready"] is False
    assert health["llm"]["ready"] is False
    assert health["tts"]["ready"] is False
    assert "incomplete" in health["reason"].lower()


@pytest.mark.asyncio
async def test_health_and_turn_pipeline_with_mocked_local_services(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        self_hosted_voice,
        "settings",
        dataclasses.replace(
            settings,
            self_hosted_voice_enabled=True,
            local_stt_url="http://local-stt:9000",
            local_llm_url="http://ollama:11434",
            local_llm_model="llama3.2:3b",
            local_tts_url="http://piper:5000",
        ),
    )

    pcm_reply = b"\x01\x00\x02\x00" * 10
    wav_reply = _make_wav_bytes(pcm_reply, sample_rate=22050)

    class FakeResp:
        def __init__(self, status_code: int = 200, json_data=None, content: bytes = b"") -> None:
            self.status_code = status_code
            self._json = json_data or {}
            self.content = content

        def json(self):
            return self._json

        def raise_for_status(self) -> None:
            if self.status_code >= 400:
                raise RuntimeError(f"HTTP {self.status_code}")

    async def fake_get(url: str, *args, **kwargs):
        if url.endswith("/api/tags"):
            return FakeResp(200, {"models": [{"name": "llama3.2:3b"}]})
        return FakeResp(200, {"status": "ok"})

    async def fake_post(url: str, *args, **kwargs):
        if url.endswith("/inference"):
            return FakeResp(200, {"text": "I would partition by tenant ID."})
        if url.endswith("/api/chat"):
            return FakeResp(200, {"message": {"content": "How would you handle hot shards?"}})
        if url.endswith("/tts"):
            return FakeResp(200, content=wav_reply)
        return FakeResp(404)

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        get = AsyncMock(side_effect=fake_get)
        post = AsyncMock(side_effect=fake_post)

    with patch("app.services.self_hosted_voice.httpx.AsyncClient", FakeAsyncClient):
        health = await self_hosted_voice.check_self_hosted_health()
        assert health["available"] is True

        pcm_in_b64 = base64.b64encode(b"\x00\x00" * 320).decode("ascii")
        turn = await self_hosted_voice.run_speech_turn(
            pcm_in_b64,
            16000,
            "You are a backend interviewer.",
            [],
        )
        assert turn["candidate_transcript"] == "I would partition by tenant ID."
        assert turn["ai_transcript"] == "How would you handle hot shards?"
        assert turn["sample_rate"] == 22050
        assert base64.b64decode(turn["ai_audio_pcm16_base64"]) == pcm_reply


def test_turn_endpoint_returns_502_when_local_engines_unavailable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        self_hosted_voice,
        "settings",
        dataclasses.replace(
            settings,
            self_hosted_voice_enabled=False,
            local_stt_url="",
            local_tts_url="",
            local_tts_model_path="",
        ),
    )
    client = TestClient(app)
    with patch("app.services.self_hosted_voice.importlib.util.find_spec", return_value=None):
        resp = client.post(
            "/ai/voice/self-hosted/turn",
            json={
                "audio_pcm16_base64": base64.b64encode(b"\x00\x00" * 160).decode("ascii"),
                "sample_rate": 16000,
                "instructions": "Interview candidate",
                "history": [],
            },
            headers={"X-Internal-Key": INTERNAL_KEY},
        )
    assert resp.status_code == 502
