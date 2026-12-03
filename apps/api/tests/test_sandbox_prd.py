"""The PRD's sandbox limits: phone minutes per day, five calls at once, the
3-minute call cap, 10 numbers per campaign and one campaign at a time."""

from __future__ import annotations

import asyncio
from datetime import timedelta
from unittest.mock import AsyncMock

import pytest

from app.auth import create_access_token
from app.config import settings
from app.rbac import BOT_SERVICE_EMAIL
from app.services import auth_service, outbound_call_service, sandbox_limits
from app.services.campaign import campaign_repository as repo
from app.services.campaign.campaign_call_dispatcher import CampaignCallDispatcher
from test_try_agent import API_KEY, EN, VISITOR, _ip, client, fake_llm, phone, stack  # noqa: F401 - fixtures

PHONE_MESSAGE = "Your organisation has used today's 60 phone minutes. They reset at midnight India time."


@pytest.fixture(autouse=True)
def _limits_on(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", True)


def _member(secure_db, org_id: str, role: str = "super_admin") -> dict[str, str]:
    email = f"o@{org_id}.example"
    secure_db["Organizations"].insert_one({"org_id": org_id, "name": f"Org {org_id}", "status": "active"})
    secure_db["Memberships"].insert_one({"email": email, "org_id": org_id, "role": role})
    return {"Authorization": f"Bearer {create_access_token({'sub': email, 'org_id': org_id, 'role': role})}"}


def _log(secure_db, org_id: str, seconds: float, call_type: str = "outbound", **extra) -> None:
    start = sandbox_limits.day_start() + timedelta(seconds=10)
    secure_db["CallLogs"].insert_one(
        {
            "call_id": f"log-{secure_db['CallLogs'].count_documents({})}",
            "org_id": org_id,
            "call_type": call_type,
            "status": "completed",
            "start_time_utc": start.isoformat(),
            "end_time_utc": (start + timedelta(seconds=seconds)).isoformat(),
            "duration": seconds,
            **extra,
        }
    )


# --- phone minutes ----------------------------------------------------------------------------


def test_phone_minutes_count_telephony_calls_only(client, secure_db):
    _log(secure_db, "pm1", 30 * 60)
    _log(secure_db, "pm1", 50 * 60, call_type="web")
    _log(secure_db, "voicera-preview", 31 * 60, billed_org_id="pm1")  # a workspace phone test
    assert sandbox_limits.phone_seconds_today("pm1") == 61 * 60
    assert sandbox_limits.browser_seconds_today("pm1") == 50 * 60
    sandbox_limits.check_call_start("pm1")  # a browser call: phone minutes don't apply
    with pytest.raises(sandbox_limits.SandboxLimitError) as refused:
        sandbox_limits.check_call_start("pm1", phone=True)
    assert str(refused.value) == PHONE_MESSAGE and refused.value.status_code == 429


def test_an_outbound_call_is_refused_when_phone_minutes_are_used(client, secure_db):
    secure_db["Agents"].insert_one(
        {"org_id": "pm2", "agent_id": "t1", "name": "Phone", "agent_category": "telephony", "telephony": {"provider": "plivo"}}
    )
    _log(secure_db, "pm2", 60 * 60)
    with pytest.raises(outbound_call_service.OutboundCallError) as refused:
        asyncio.run(outbound_call_service.initiate_outbound_call("pm2", "t1", "+919876500011", from_number="+918000000101"))
    assert refused.value.status_code == 429 and refused.value.message == PHONE_MESSAGE


def test_a_workspace_phone_test_is_refused_when_phone_minutes_are_used(client, secure_db, fake_llm, stack, phone):
    headers = _member(secure_db, "pm3")
    _log(secure_db, "pm3", 60 * 60)
    prep = client.post("/api/v1/try/prepare", json={**EN, "delivery": "phone"}, headers={**_ip(1), **headers}).json()
    r = client.post(
        "/api/v1/try/phone/workspace",
        json={"agent_id": prep["agent_id"], "preview_token": prep["preview_token"], "phone": VISITOR},
        headers={**_ip(1), **headers},
    )
    assert r.status_code == 429 and r.json()["detail"] == PHONE_MESSAGE
    assert phone.await_count == 0


def test_a_builder_browser_test_counts_for_the_workspace_and_stops_at_180(client, secure_db, fake_llm, stack):
    headers = _member(secure_db, "pm9")
    prep = client.post("/api/v1/try/prepare", json={**EN, "delivery": "browser"}, headers={**_ip(2), **headers}).json()
    ref = {"agent_id": prep["agent_id"], "preview_token": prep["preview_token"]}
    r = client.post("/api/v1/try/call", json=ref, headers={**_ip(2), **headers})
    assert r.status_code == 200
    assert secure_db["CallLogs"].find_one({"call_id": r.json()["call_id"]})["billed_org_id"] == "pm9"
    _log(secure_db, "pm9", 180 * 60, call_type="web")
    r = client.post("/api/v1/try/call", json=ref, headers={**_ip(2), **headers})
    assert r.status_code == 429 and "180 browser test minutes" in r.json()["detail"]


def test_phone_minutes_off_when_set_to_zero_or_limits_off(client, secure_db, monkeypatch):
    _log(secure_db, "pm4", 70 * 60)
    monkeypatch.setattr(settings, "SANDBOX_PHONE_MINUTES_PER_DAY", 0)
    sandbox_limits.check_call_start("pm4", phone=True)
    monkeypatch.setattr(settings, "SANDBOX_PHONE_MINUTES_PER_DAY", 60)
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", False)
    sandbox_limits.check_call_start("pm4", phone=True)


def test_test_minutes_default_to_180(client, secure_db):
    assert settings.SANDBOX_TEST_MINUTES_PER_DAY == 180
    _log(secure_db, "pm5", 180 * 60, call_type="web")
    with pytest.raises(sandbox_limits.SandboxLimitError, match="180 browser test minutes"):
        sandbox_limits.check_call_start("pm5")


def test_browser_and_phone_minutes_are_separate(client, secure_db):
    # 179 browser minutes and 59 phone minutes: neither kind is used up by the other.
    _log(secure_db, "pm6", 179 * 60, call_type="web")
    _log(secure_db, "pm6", 59 * 60)
    sandbox_limits.check_call_start("pm6")
    sandbox_limits.check_call_start("pm6", phone=True)
    # Phone minutes used up: phone calls stop, browser calls go on.
    _log(secure_db, "pm7", 60 * 60, call_type="inbound")
    sandbox_limits.check_call_start("pm7")
    with pytest.raises(sandbox_limits.SandboxLimitError, match="60 phone minutes"):
        sandbox_limits.check_call_start("pm7", phone=True)
    # Browser minutes used up: browser calls stop, phone calls go on.
    _log(secure_db, "pm8", 180 * 60, call_type="web")
    sandbox_limits.check_call_start("pm8", phone=True)
    with pytest.raises(sandbox_limits.SandboxLimitError, match="180 browser test minutes"):
        sandbox_limits.check_call_start("pm8")


def test_concurrency_uses_the_sandbox_setting_only_while_limits_are_on(client, monkeypatch):
    monkeypatch.setattr(settings, "DEFAULT_ORG_CONCURRENCY_LIMIT", 10)
    assert sandbox_limits.concurrency_limit() == 5
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", False)
    assert sandbox_limits.concurrency_limit() == 10


# --- campaigns -------------------------------------------------------------------------------


def _campaign(campaign_id: str, org_id: str, state: str, **extra) -> dict:
    return {"campaign_id": campaign_id, "org_id": org_id, "name": campaign_id, "agent_id": "t1", "source_type": "csv",
            "source_id": "CSET-x", "state": state, **extra}


def test_a_campaign_upload_over_ten_numbers_is_refused(client, secure_db):
    headers = _member(secure_db, "cp1")
    rows = "\n".join(f"+9198765{n:05d}" for n in range(14))
    r = client.post(
        "/api/v1/campaign/upload", files={"file": ("farmers.csv", f"phone_number\n{rows}\n".encode(), "text/csv")}, headers=headers
    )
    assert r.status_code == 400 and r.json()["detail"] == "farmers.csv has 14 numbers. Sandbox campaigns can call up to 10."
    assert secure_db["SecureContacts"].count_documents({}) == 0  # refused before anything is stored
    ten = "\n".join(f"+9198765{n:05d}" for n in range(10))
    ok = client.post(
        "/api/v1/campaign/upload", files={"file": ("ten.csv", f"phone_number\n{ten}\n".encode(), "text/csv")}, headers=headers
    )
    assert ok.status_code == 201, ok.text


def test_campaign_rows_off_when_limits_are_off(monkeypatch):
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", False)
    sandbox_limits.check_campaign_rows("big.csv", 5000)


def test_one_campaign_at_a_time(client, secure_db, monkeypatch):
    from app.services.campaign.runner import campaign_runner_service

    headers = _member(secure_db, "cp2")
    monkeypatch.setattr(campaign_runner_service, "start_campaign", AsyncMock())
    monkeypatch.setattr(campaign_runner_service, "resume_campaign", AsyncMock())
    secure_db["Campaigns"].insert_many([_campaign("c-run", "cp2", "running"), _campaign("c-new", "cp2", "created")])
    refused = client.post("/api/v1/campaign/c-new/start", headers=headers)
    assert refused.status_code == 409 and refused.json()["detail"] == "One campaign can run at a time in the sandbox."
    # Paused by the sandbox's daily limit: it still holds the slot.
    secure_db["Campaigns"].update_one({"campaign_id": "c-run"}, {"$set": {"state": "paused", "paused_reason": "sandbox_daily_limit"}})
    assert client.post("/api/v1/campaign/c-new/start", headers=headers).status_code == 409
    # Paused by hand: it doesn't, but resuming it later is refused while the other runs.
    secure_db["Campaigns"].update_one({"campaign_id": "c-run"}, {"$set": {"paused_reason": "user"}})
    assert client.post("/api/v1/campaign/c-new/start", headers=headers).status_code == 200
    secure_db["Campaigns"].update_one({"campaign_id": "c-new"}, {"$set": {"state": "running"}})
    assert client.post("/api/v1/campaign/c-run/resume", headers=headers).status_code == 409
    # Other organisations' campaigns don't count.
    secure_db["Campaigns"].insert_one(_campaign("c-other", "cp3", "created"))
    sandbox_limits.check_campaign_start("cp3", "c-other")


def test_a_campaign_out_of_phone_minutes_pauses_instead_of_failing_contacts(client, secure_db):
    secure_db["Campaigns"].insert_one(_campaign("c-day", "cp4", "running"))
    repo.bulk_create_queued_runs(
        [{"campaign_id": "c-day", "source_uuid": f"s{n}", "context_variables": {"contact_id": f"ct{n}"}, "state": "queued"} for n in range(3)]
    )
    _log(secure_db, "cp4", 60 * 60)
    assert asyncio.run(CampaignCallDispatcher().process_batch("c-day")) == 0
    campaign = secure_db["Campaigns"].find_one({"campaign_id": "c-day"})
    assert campaign["state"] == "paused" and campaign["paused_reason"] == "sandbox_daily_limit"
    assert campaign["paused_message"] == PHONE_MESSAGE
    assert {r["state"] for r in secure_db["QueuedRuns"].find({"campaign_id": "c-day"})} == {"queued"}


# --- the 3-minute cap ------------------------------------------------------------------------


def _saved_agent(client, secure_db, org_id: str) -> tuple[str, dict[str, str]]:
    headers = _member(secure_db, org_id)
    auth_service.upsert_provider_auth(org_id, "openai", {"api_key": "sk-test-0000000000000000000000000000000000"})
    r = client.post("/api/v1/try/save", json=EN, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["agent_id"], headers


def _bot(org_id: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token({'sub': BOT_SERVICE_EMAIL, 'org_id': org_id, 'role': 'admin'})}"}


def _timeout(response) -> float | None:
    assert response.status_code == 200, response.text
    return response.json()["config"]["behaviour"]["call_timeout_seconds"]


def test_the_runtime_gets_the_three_minute_cap_people_see_their_own_setting(client, secure_db, fake_llm, stack):
    agent_id, headers = _saved_agent(client, secure_db, "cl1")
    assert _timeout(client.get(f"/api/v1/agents/{agent_id}", headers=headers)) is None
    assert _timeout(client.get(f"/api/v1/agents/{agent_id}", headers=_bot("cl1"))) == 180
    secure_db["Agents"].update_one({"agent_id": agent_id}, {"$set": {"config.behaviour.call_timeout_seconds": 120}})
    assert _timeout(client.get(f"/api/v1/agents/{agent_id}", headers=_bot("cl1"))) == 120  # shorter stays
    secure_db["Agents"].update_one({"agent_id": agent_id}, {"$set": {"config.behaviour.call_timeout_seconds": 600}})
    assert _timeout(client.get(f"/api/v1/agents/{agent_id}", headers=_bot("cl1"))) == 180


def test_no_cap_when_limits_are_off(client, secure_db, fake_llm, stack, monkeypatch):
    agent_id, _ = _saved_agent(client, secure_db, "cl2")
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", False)
    assert _timeout(client.get(f"/api/v1/agents/{agent_id}", headers=_bot("cl2"))) is None


def test_inbound_lookup_by_number_is_capped_too(client, secure_db, fake_llm, stack, monkeypatch):
    from app.services import phone_number_service

    agent_id, headers = _saved_agent(client, secure_db, "cl3")
    agent = client.get(f"/api/v1/agents/{agent_id}", headers=headers).json()
    monkeypatch.setattr(phone_number_service, "get_agent_by_phone", lambda number: agent)
    r = client.get("/api/v1/agents/by-phone/%2B918000000101", headers={"X-API-Key": API_KEY, **_bot("cl3")})
    assert _timeout(r) == 180


def test_clamp_sets_a_behaviour_when_there_is_none(monkeypatch):
    monkeypatch.setattr(settings, "SANDBOX_MAX_CALL_SECONDS", 180)
    assert sandbox_limits.clamp_call_seconds({"config": {}})["config"]["behaviour"]["call_timeout_seconds"] == 180
    monkeypatch.setattr(settings, "SANDBOX_MAX_CALL_SECONDS", 0)
    assert sandbox_limits.clamp_call_seconds({"config": {}}) == {"config": {}}
