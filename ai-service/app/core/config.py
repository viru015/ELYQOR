import os
from dataclasses import dataclass
from typing import List


@dataclass(frozen=True)
class Settings:
    provider: str = os.getenv("AI_PROVIDER", "mock")
    model: str = os.getenv("AI_MODEL", "mock-model")
    base_url: str = os.getenv("AI_BASE_URL", "")
    api_key: str = os.getenv("AI_API_KEY", "")
    timeout_seconds: float = float(os.getenv("AI_TIMEOUT_SECONDS", "30"))
    max_retries: int = int(os.getenv("AI_MAX_RETRIES", "3"))
    internal_key: str = os.getenv("AI_INTERNAL_KEY", "dev-internal-key-change-me")

    @property
    def is_mock(self) -> bool:
        return self.provider.lower() == "mock"

    @property
    def is_configured(self) -> bool:
        return bool(self.base_url and self.api_key)


settings = Settings()
