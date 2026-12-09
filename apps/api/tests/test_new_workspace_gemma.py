"""Gemma for everyone: when the platform lends its OpenAI-compatible (Gemma)
server, a brand-new workspace sees it as connected, the voice runtime gets its
address, and agents built in the Package Builder think on Gemma."""

from __future__ import annotations

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app import rbac
from app.auth import create_access_token
from app.config import get_settings, settings
from app.rbac import BOT_SERVICE_EMAIL
from app.services import auth_service, try_stack

PLATFORM = "platform01"
NEW = "signup01"
GEMMA_URL = "http://gemma.test:8000/v1"


@pytest.fixture
def client(vault_env, secure_db, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "PROVIDER_AUTH_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setattr(settings, "DEFAULT_PROVIDERS_ORG_ID", PLATFORM)
    monkeypatch.setattr(settings, "DEFAULT_PROVIDERS", "openai,openai_compatible")
    monkeypatch.setattr(settings, "TRY_LLM_PROVIDER", "openai_compatible,openai")
    monkeypatch.setattr(settings, "TRY_LLM_MODEL", "gemma-4-26b-a4b")
    get_settings.cache_clear()
    rbac.invalidate_cache()
    for org in (PLATFORM, NEW):
        secure_db["Organizations"].insert_one({"org_id": org, "name": org, "status": "active"})
        secure_db["Memberships"].insert_one({"email": f"owner@{org}.example", "org_id": org, "role": "super_admin"})
    auth_service.upsert_provider_auth(PLATFORM, "openai", {"api_key": "sk-test-platform"})
    auth_service.upsert_provider_auth(PLATFORM, "openai_compatible", {"api_key": "not-needed", "base_url": GEMMA_URL})
    import app.main as main_module

    yield TestClient(main_module.app)
    rbac.invalidate_cache()


def _token(org: str, email: str) -> dict[str, str]:
    token = create_access_token({"sub": email, "email": email, "org_id": org, "role": "super_admin"})
    return {"Authorization": f"Bearer {token}"}


def test_a_new_signup_has_gemma_provided(client):
    assert "openai_compatible" in auth_service.available_providers(NEW)
    llm = client.get("/api/v1/configuration/llm", headers=_token(NEW, f"owner@{NEW}.example")).json()
    assert llm["openai_compatible"]["authenticated"] is True


def test_the_voice_runtime_gets_the_gemma_address_for_a_new_signup(client):
    r = client.get("/api/v1/auth/openai_compatible", headers=_token(NEW, BOT_SERVICE_EMAIL))
    assert r.status_code == 200
    assert r.json()["auth"]["base_url"] == GEMMA_URL


@pytest.mark.parametrize("language", ["hi", "en"])
def test_package_builder_agents_think_on_gemma(client, language):
    models = try_stack.build_models(language, set(auth_service.available_providers(NEW)))
    assert models["llm_config"]["provider"] == "openai_compatible"
    assert models["llm_config"]["model"] == "gemma-4-26b-a4b"
