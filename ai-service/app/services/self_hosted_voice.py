"""Self-hosted local voice interview pipeline: Local STT + Local LLM + Local TTS.

Zero paid API dependency. Explicitly verifies availability of all three local engines
(STT, LLM, TTS) and refuses to report available unless all three are configured and reachable.
"""

from __future__ import annotations

import base64
import importlib.util
import io
import logging
import os
import shutil
import subprocess
import tempfile
import wave
from typing import Any

import httpx

from app.core.config import settings

log = logging.getLogger("ai-service.self-hosted-voice")

_whisper_model: Any = None


def _pcm16_to_wav_bytes(pcm_bytes: bytes, sample_rate: int = 16000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm_bytes)
    return buf.getvalue()


def _wav_bytes_to_pcm16(wav_bytes: bytes) -> tuple[bytes, int]:
    buf = io.BytesIO(wav_bytes)
    with wave.open(buf, "rb") as wf:
        rate = wf.getframerate()
        frames = wf.readframes(wf.getnframes())
    return frames, rate


async def check_self_hosted_health() -> dict[str, Any]:
    if not settings.self_hosted_voice_enabled:
        return {
            "available": False,
            "enabled": False,
            "llm_model": settings.local_llm_model,
            "stt": {"ready": False, "engine": settings.local_stt_engine},
            "llm": {"ready": False, "model": settings.local_llm_model},
            "tts": {"ready": False, "engine": settings.local_tts_engine},
            "reason": "Self-hosted voice stack is disabled (set SELF_HOSTED_VOICE_ENABLED=true and configure local STT, LLM, and TTS).",
        }

    missing: list[str] = []

    # 1. Check Local STT
    stt_ready = False
    stt_detail = ""
    if settings.local_stt_url:
        try:
            async with httpx.AsyncClient(timeout=2.5) as client:
                r = await client.get(settings.local_stt_url.rstrip("/") + "/health")
                stt_ready = r.status_code < 400
                stt_detail = f"HTTP STT ({settings.local_stt_url})"
        except Exception as exc:
            stt_detail = f"Local STT server unreachable at {settings.local_stt_url}: {exc}"
    elif importlib.util.find_spec("faster_whisper") is not None:
        stt_ready = True
        stt_detail = f"faster-whisper ({settings.local_stt_model})"
    else:
        stt_detail = "faster-whisper Python package is not installed and LOCAL_STT_URL is unset."
    if not stt_ready:
        missing.append(f"STT: {stt_detail}")

    # 2. Check Local LLM (Ollama /api/tags or OpenAI-compatible /v1/models)
    llm_ready = False
    llm_detail = ""
    base = settings.local_llm_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            r = await client.get(f"{base}/api/tags")
            if r.status_code == 200:
                models = [m.get("name", "") for m in r.json().get("models", [])]
                target = settings.local_llm_model
                if any(m == target or m.startswith(f"{target}:") for m in models):
                    llm_ready = True
                    llm_detail = f"Ollama ({target})"
                else:
                    llm_detail = f"Ollama running at {base}, but model '{target}' is not pulled (found: {models})."
            else:
                llm_detail = f"Local LLM at {base} returned HTTP {r.status_code}"
    except Exception as exc:
        llm_detail = f"Local LLM unreachable at {base}: {exc}"
    if not llm_ready:
        missing.append(f"LLM: {llm_detail}")

    # 3. Check Local TTS (HTTP service or Piper CLI + ONNX voice model)
    tts_ready = False
    tts_detail = ""
    if settings.local_tts_url:
        try:
            async with httpx.AsyncClient(timeout=2.5) as client:
                r = await client.get(settings.local_tts_url.rstrip("/") + "/health")
                tts_ready = r.status_code < 400
                tts_detail = f"HTTP TTS ({settings.local_tts_url})"
        except Exception as exc:
            tts_detail = f"Local TTS server unreachable at {settings.local_tts_url}: {exc}"
    else:
        piper_bin = shutil.which("piper")
        model_exists = bool(settings.local_tts_model_path and os.path.isfile(settings.local_tts_model_path))
        if piper_bin and model_exists:
            tts_ready = True
            tts_detail = f"Piper CLI ({os.path.basename(settings.local_tts_model_path)})"
        else:
            tts_detail = "Piper binary or LOCAL_TTS_MODEL_PATH (.onnx) missing and LOCAL_TTS_URL is unset."
    if not tts_ready:
        missing.append(f"TTS: {tts_detail}")

    available = stt_ready and llm_ready and tts_ready
    reason = (
        f"Self-hosted voice stack ready ({stt_detail} + {llm_detail} + {tts_detail})."
        if available
        else "Self-hosted voice stack incomplete: " + "; ".join(missing)
    )

    return {
        "available": available,
        "enabled": True,
        "llm_model": settings.local_llm_model,
        "stt": {"ready": stt_ready, "detail": stt_detail},
        "llm": {"ready": llm_ready, "detail": llm_detail},
        "tts": {"ready": tts_ready, "detail": tts_detail},
        "reason": reason,
    }


async def transcribe_local_pcm16(pcm_bytes: bytes, sample_rate: int = 16000) -> str:
    wav_bytes = _pcm16_to_wav_bytes(pcm_bytes, sample_rate)

    if settings.local_stt_url:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                settings.local_stt_url.rstrip("/") + "/inference",
                files={"file": ("speech.wav", wav_bytes, "audio/wav")},
            )
            resp.raise_for_status()
            data = resp.json()
            return str(data.get("text", "")).strip()

    global _whisper_model
    if importlib.util.find_spec("faster_whisper") is None:
        raise RuntimeError("Local STT unavailable: faster-whisper not installed and LOCAL_STT_URL not set.")

    from faster_whisper import WhisperModel  # type: ignore

    if _whisper_model is None:
        _whisper_model = WhisperModel(settings.local_stt_model, device="cpu", compute_type="int8")

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp:
        tmp.write(wav_bytes)
        tmp.flush()
        segments, _ = _whisper_model.transcribe(tmp.name, beam_size=1, language="en")
        return " ".join(seg.text.strip() for seg in segments if seg.text).strip()


async def generate_local_llm_reply(
    instructions: str,
    history: list[dict[str, str]],
    user_message: str,
) -> str:
    messages: list[dict[str, str]] = [{"role": "system", "content": instructions}]
    for item in history[-12:]:
        role = item.get("role", "user")
        content = item.get("content", "")
        if content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": user_message})

    base = settings.local_llm_url.rstrip("/")
    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(
            f"{base}/api/chat",
            json={
                "model": settings.local_llm_model,
                "messages": messages,
                "stream": False,
                "options": {"temperature": 0.4, "num_predict": 220},
            },
        )
        resp.raise_for_status()
        data = resp.json()
        content = data.get("message", {}).get("content", "")
        return str(content).strip()


async def synthesize_local_tts(text: str) -> tuple[str, int]:
    if not text.strip():
        return "", 22050

    if settings.local_tts_url:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                settings.local_tts_url.rstrip("/") + "/tts",
                json={"text": text},
            )
            resp.raise_for_status()
            pcm, rate = _wav_bytes_to_pcm16(resp.content)
            return base64.b64encode(pcm).decode("ascii"), rate

    piper_bin = shutil.which("piper")
    if not piper_bin or not settings.local_tts_model_path or not os.path.isfile(settings.local_tts_model_path):
        raise RuntimeError("Local TTS unavailable: Piper binary or ONNX voice model missing.")

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp_wav:
        proc = subprocess.run(
            [piper_bin, "--model", settings.local_tts_model_path, "--output_file", tmp_wav.name],
            input=text.encode("utf-8"),
            capture_output=True,
            timeout=30,
            check=True,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"Piper TTS failed: {proc.stderr.decode('utf-8', errors='ignore')}")
        tmp_wav.seek(0)
        pcm, rate = _wav_bytes_to_pcm16(tmp_wav.read())
        return base64.b64encode(pcm).decode("ascii"), rate


async def run_opening_turn(instructions: str, prompt: str) -> dict[str, Any]:
    ai_text = await generate_local_llm_reply(instructions, [], prompt)
    audio_b64, sample_rate = await synthesize_local_tts(ai_text)
    return {
        "ai_transcript": ai_text,
        "ai_audio_pcm16_base64": audio_b64,
        "sample_rate": sample_rate,
    }


async def run_speech_turn(
    audio_pcm16_base64: str,
    sample_rate: int,
    instructions: str,
    history: list[dict[str, str]],
) -> dict[str, Any]:
    pcm_bytes = base64.b64decode(audio_pcm16_base64)
    candidate_text = await transcribe_local_pcm16(pcm_bytes, sample_rate)
    if not candidate_text:
        return {
            "candidate_transcript": "",
            "ai_transcript": "",
            "ai_audio_pcm16_base64": "",
            "sample_rate": 22050,
        }
    ai_text = await generate_local_llm_reply(instructions, history, candidate_text)
    audio_b64, out_rate = await synthesize_local_tts(ai_text)
    return {
        "candidate_transcript": candidate_text,
        "ai_transcript": ai_text,
        "ai_audio_pcm16_base64": audio_b64,
        "sample_rate": out_rate,
    }
