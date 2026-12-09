"""The public builder's own text (prompts, greetings, translations) can run on a
team's own OpenAI-compatible server (e.g. Gemma) lent by the platform."""

from __future__ import annotations

import pytest

from app.config import settings
from app.services import auth_service, try_agent

GEMMA = {"auth": {"base_url": "http://lpfork-model-proxy:8000/v1", "api_key": "not-needed"}}


@pytest.fixture
def lent(monkeypatch):
    stores = {"openai_compatible": GEMMA, "openai": {"auth": {"api_key": "sk-platform"}}}
    monkeypatch.setattr(auth_service, "lent_providers", lambda: set(stores))
    monkeypatch.setattr(auth_service, "default_provider_auth", lambda provider: stores.get(provider))
    monkeypatch.setattr(settings, "TRY_LLM_PROVIDER", "openai_compatible,openai")
    monkeypatch.setattr(settings, "TRY_LLM_API_KEY", "")
    monkeypatch.setattr(settings, "TRY_KEY_ORG_ID", "")
    monkeypatch.setattr(settings, "TRY_LLM_MODEL", "")
    return stores


def test_the_builder_text_uses_the_lent_gemma_server(lent):
    provider, model, key, source = try_agent.resolve_text_model()
    assert (provider, model, key) == ("openai_compatible", "gemma-4-26b-a4b", "not-needed")
    client, provider, model = try_agent._client()
    assert str(client.base_url).rstrip("/") == "http://lpfork-model-proxy:8000/v1"


def test_without_the_servers_address_it_falls_back_to_openai(lent):
    lent["openai_compatible"] = {"auth": {"api_key": "not-needed"}}
    provider, model, _key, _source = try_agent.resolve_text_model()
    assert (provider, model) == ("openai", "gpt-4.1")
    client, _, _ = try_agent._client()
    assert "api.openai.com" in str(client.base_url)
