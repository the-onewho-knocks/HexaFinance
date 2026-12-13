from core.config import settings
from providers.llm.gemini_provider import GeminiProvider
from providers.llm.groq_provider import GroqProvider
from providers.llm.lmstudio_provider import LMStudioProvider
from schemas.llm import LLMRequest, LLMResponse


class LLMGateway:
    def __init__(self):
        self._provider = None
        if settings.lmstudio_chat_model:
            self._provider = LMStudioProvider()
        elif settings.groq_api_key:
            self._provider = GroqProvider()
        elif settings.gemini_api_key:
            self._provider = GeminiProvider()

    @property
    def available(self) -> bool:
        return self._provider is not None

    async def complete(self, req: LLMRequest) -> LLMResponse:
        if self._provider is None:
            raise RuntimeError("No research chat provider is configured")
        return await self._provider.complete(req)
