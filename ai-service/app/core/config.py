import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    provider: str = os.getenv("AI_PROVIDER", "mock")
    model: str = os.getenv("AI_MODEL", "mock-model")
    base_url: str = os.getenv("AI_BASE_URL", "")
    api_key: str = os.getenv("AI_API_KEY", "")
    timeout_seconds: float = float(os.getenv("AI_TIMEOUT_SECONDS", "30"))
    max_retries: int = int(os.getenv("AI_MAX_RETRIES", "3"))
    internal_key: str = os.getenv("AI_INTERNAL_KEY", "dev-internal-key-change-me")

    # NVIDIA Nemotron provider configuration
    nvidia_api_key: str = os.getenv("NVIDIA_API_KEY", "")
    nvidia_base_url: str = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
    nvidia_model: str = os.getenv("NVIDIA_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b")
    nvidia_reasoning_effort: str = os.getenv("NVIDIA_REASONING_EFFORT", "low")
    nvidia_max_tokens: int = int(os.getenv("NVIDIA_MAX_TOKENS", "4096"))

    # Self-hosted local voice stack configuration (zero paid API dependency)
    self_hosted_voice_enabled: bool = os.getenv("SELF_HOSTED_VOICE_ENABLED", "false").lower() == "true"
    local_stt_engine: str = os.getenv("LOCAL_STT_ENGINE", "faster-whisper")
    local_stt_model: str = os.getenv("LOCAL_STT_MODEL", "tiny.en")
    local_stt_url: str = os.getenv("LOCAL_STT_URL", "")
    local_llm_url: str = os.getenv("LOCAL_LLM_URL", "http://host.docker.internal:11434")
    local_llm_model: str = os.getenv("LOCAL_LLM_MODEL", "qwen2.5:1.5b")
    local_tts_engine: str = os.getenv("LOCAL_TTS_ENGINE", "piper")
    local_tts_model_path: str = os.getenv("LOCAL_TTS_MODEL_PATH", "")
    local_tts_url: str = os.getenv("LOCAL_TTS_URL", "")

    @property
    def is_mock(self) -> bool:
        return self.provider.lower() == "mock"

    @property
    def is_configured(self) -> bool:
        return bool(self.base_url and self.api_key)

    @property
    def nvidia_configured(self) -> bool:
        return bool(self.nvidia_base_url and self.nvidia_api_key)


settings = Settings()
