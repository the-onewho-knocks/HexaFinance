import asyncio

import httpx

from core.config import settings
from core.exceptions import LLMError
from schemas.llm import LLMRequest, LLMResponse


class LMStudioProvider:
    async def complete(self, req: LLMRequest) -> LLMResponse:
        model = req.model or settings.lmstudio_chat_model
        messages = []
        if req.system:
            messages.append({"role": "system", "content": req.system})
        messages.append({"role": "user", "content": req.prompt})
        headers = {}
        if settings.lmstudio_api_key:
            headers["Authorization"] = f"Bearer {settings.lmstudio_api_key}"

        try:
            async with asyncio.timeout(settings.lmstudio_timeout_seconds), httpx.AsyncClient(timeout=settings.lmstudio_timeout_seconds, trust_env=False) as client:
                response = await client.post(
                    f"{settings.lmstudio_base_url.rstrip('/')}/chat/completions",
                    headers=headers,
                    json={
                        "model": model,
                        "messages": messages,
                        "max_tokens": req.max_tokens,
                        "temperature": req.temperature,
                        "stream": False,
                    },
                )
                response.raise_for_status()
                result = response.json()

            choice = result["choices"][0]
            content = choice["message"]["content"]
            if choice.get("finish_reason") == "length" or not isinstance(content, str) or not content.strip():
                raise LLMError("LM Studio returned an empty or truncated completion")
            usage = result.get("usage") or {}
            return LLMResponse(
                text=content,
                model=result.get("model") or model,
                input_tokens=usage.get("prompt_tokens") or 0,
                output_tokens=usage.get("completion_tokens") or 0,
            )
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in (401, 403):
                raise LLMError("LM Studio requires a valid LMSTUDIO_API_KEY") from exc
            raise LLMError(f"LM Studio returned HTTP {exc.response.status_code}") from exc
        except (TimeoutError, httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            raise LLMError("LM Studio completion failed") from exc
