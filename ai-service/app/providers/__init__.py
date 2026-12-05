"""Provider factory: selects the AI provider based on configuration."""

from app.core.config import settings
from app.providers.base import AIProvider
from app.providers.mock_provider import MockProvider

try:  # pragma: no cover - optional import
    from app.providers.openai_provider import OpenAIProvider  # noqa: F401
    _HAS_OPENAI = True
except Exception:  # pragma: no cover
    _HAS_OPENAI = False


def get_provider() -> AIProvider:
    name = settings.provider.lower()
    if name == "mock":
        return MockProvider()
    if name in ("openai", "openai-compatible", "anthropic-compatible"):
        if not _HAS_OPENAI:
            raise RuntimeError("OpenAI provider requested but openai_provider module is unavailable")
        if not settings.is_configured:
            raise RuntimeError(
                "OpenAI-compatible provider selected but AI_BASE_URL/AI_API_KEY are not configured"
            )
        return OpenAIProvider()
    raise ValueError(f"Unknown AI provider: {settings.provider}")
