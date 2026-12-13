import json

import httpx
import pytest

from agents.aggregation_agent import AggregationAgent
from core.config import settings
from providers.llm.gateway import LLMGateway
from providers.llm.lmstudio_provider import LMStudioProvider
from schemas.llm import LLMRequest


@pytest.mark.asyncio
async def test_lmstudio_takes_priority_and_forwards_the_request(monkeypatch):
    monkeypatch.setattr(settings, "lmstudio_chat_model", "local-model")
    monkeypatch.setattr(settings, "lmstudio_api_key", "test-token")
    monkeypatch.setattr(settings, "lmstudio_base_url", "http://127.0.0.1:1234/v1/")
    monkeypatch.setattr(settings, "gemini_api_key", "unused")
    monkeypatch.setattr(settings, "groq_api_key", "unused")

    def respond(request):
        assert request.url.path == "/v1/chat/completions"
        assert request.headers["authorization"] == "Bearer test-token"
        body = json.loads(request.content)
        assert body["model"] == "local-model"
        assert body["messages"] == [
            {"role": "system", "content": "Use the source data."},
            {"role": "user", "content": "Summarize."},
        ]
        return httpx.Response(200, json={
            "choices": [{"message": {"content": "Summary."}, "finish_reason": "stop"}],
            "usage": {"prompt_tokens": 4, "completion_tokens": 2},
        })

    client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: client(transport=httpx.MockTransport(respond), **kwargs))
    response = await LLMGateway().complete(LLMRequest(prompt="Summarize.", system="Use the source data."))
    assert (response.text, response.model, response.input_tokens, response.output_tokens) == ("Summary.", "local-model", 4, 2)


@pytest.mark.asyncio
async def test_research_falls_back_when_lmstudio_is_unavailable(monkeypatch):
    monkeypatch.setattr(settings, "lmstudio_chat_model", "local-model")

    def unavailable(request):
        raise httpx.ConnectError("server offline", request=request)

    client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: client(transport=httpx.MockTransport(unavailable), **kwargs))
    agent = AggregationAgent()
    assert isinstance(agent._llm._provider, LMStudioProvider)
    report = await agent.run({})
    assert report["source"] == "deterministic"
