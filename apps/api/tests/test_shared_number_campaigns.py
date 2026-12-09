"""Sandbox campaigns on the shared number: creating one with any agent, the
dispatcher's handling of refused rows, redials, the start lock, and the
midnight auto-resume."""

from __future__ import annotations

import asyncio
import os
from datetime import datetime, timedelta, timezone
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
import redis.asyncio as aioredis

from app.auth import create_access_token
from app.config import settings
from app.services import shared_telephony as st
from app.services.campaign import campaign_call_dispatcher as dispatcher_module
from app.services.campaign import campaign_repository as repo
from app.services.campaign import sandbox_campaigns
from app.services.campaign.campaign_call_dispatcher import CampaignCallDispatcher
from app.services.campaign.runner import campaign_runner_service
from test_try_agent import client, phone  # noqa: F401 - fixtures

TEST_REDIS_URL = os.environ.get("RTK_TEST_REDIS_URL", "redis://:redissecret@localhost:6379/15")
SHARED = "+918000000202"


@pytest_asyncio.fixture(autouse=True)
async def _redis(monkeypatch):
    monkeypatch.setattr(settings, "REDIS_URL", TEST_REDIS_URL)
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", True)
    monkeypatch.setattr(st, "_client", None)
    r = aioredis.from_url(TEST_REDIS_URL, decode_responses=True)
    await r.flushdb()
    yield
    await r.flushdb()
    await r.aclose()
    monkeypatch.setattr(st, "_client", None)


def _member(secure_db, org_id: str) -> dict[str, str]:
    email = f"o@{org_id}.example"
    secure_db["Organizations"].insert_one({"org_id": org_id, "name": f"Org {org_id}", "status": "active"})
    secure_db["Memberships"].insert_one({"email": email, "org_id": org_id, "role": "super_admin"})
    return {"Authorization": f"Bearer {create_access_token({'sub': email, 'org_id': org_id, 'role': 'super_admin'})}"}


def _campaign(campaign_id: str, org_id: str, state: str, **extra) -> dict:
    return {"campaign_id": campaign_id, "org_id": org_id, "name": campaign_id, "agent_id": "a1", "source_type": "csv",
            "source_id": "CSET-x", "state": state, **extra}


# --- create, duplicate, redial ------------------------------------------------------------------


def test_a_shared_number_campaign_takes_any_agent(client, secure_db, phone):
    headers = _member(secure_db, "sc1")
    secure_db["Agents"].insert_one({"org_id": "sc1", "agent_id": "a1", "name": "Browser", "agent_category": "websocket"})
    validation = type("V", (), {"is_valid": True, "error": None, "rows": [["+919876500001"]] * 3})()
    with (
        patch("app.routers.campaign._validate_source_owner"),
        patch("app.routers.campaign.get_sync_service") as sync,
    ):
        sync.return_value = AsyncMock(validate_source=AsyncMock(return_value=validation))
        r = client.post(
            "/api/v1/campaign/create",
            json={"name": "Shared", "agent_id": "a1", "source_type": "csv", "source_id": "CSET-x", "max_concurrency": 2},
            headers=headers,
        )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["platform_telephony"] is True
    assert body["from_number"] == SHARED and body["telephony_provider"] == "plivo"
    assert body["orchestrator_metadata"]["max_concurrency"] == 5


def test_a_redial_of_a_shared_campaign_stays_on_the_shared_number(client, secure_db, phone):
    headers = _member(secure_db, "sc2")
    secure_db["Campaigns"].insert_one(
        _campaign("c-par", "sc2", "completed", platform_telephony=True, from_number="+910000000000",
                  telephony_provider="plivo", orchestrator_metadata={"max_concurrency": 2})
    )
    with patch("app.routers.campaign.repo.get_redial_candidates", return_value=[{"context_variables": {"contact_id": "ct1"}}]):
        r = client.post("/api/v1/campaign/c-par/redial", json={"name": "Again"}, headers=headers)
    assert r.status_code == 201, r.text
    child = secure_db["Campaigns"].find_one({"campaign_id": r.json()["campaign_id"]})
    assert child["platform_telephony"] is True and child["from_number"] == SHARED
    assert child["orchestrator_metadata"]["max_concurrency"] == 5
    assert child["orchestrator_metadata"]["parent_campaign_id"] == "c-par"


def test_a_redial_is_refused_once_shared_calls_are_off(client, secure_db, phone, monkeypatch):
    headers = _member(secure_db, "sc3")
    secure_db["Campaigns"].insert_one(_campaign("c-par", "sc3", "completed", platform_telephony=True))
    monkeypatch.setattr(settings, "SANDBOX_PHONE_NUMBER", "")
    with patch("app.routers.campaign.repo.get_redial_candidates", return_value=[{"context_variables": {}}]):
        r = client.post("/api/v1/campaign/c-par/redial", json={"name": "Again"}, headers=headers)
    assert r.status_code == 409


def test_rows_show_numbers_waiting_and_skipped(client, secure_db):
    headers = _member(secure_db, "sc4")
    secure_db["Campaigns"].insert_one(_campaign("c-rows", "sc4", "running"))
    repo.bulk_create_queued_runs(
        [
            {"campaign_id": "c-rows", "source_uuid": "s0", "context_variables": {"phone_number": "+919876500001"}, "state": "queued"},
            {"campaign_id": "c-rows", "source_uuid": "s1", "context_variables": {"contact_id": "ct1"}, "state": "queued"},
        ]
    )
    secure_db["QueuedRuns"].update_one({"source_uuid": "s1"}, {"$set": {"state": "skipped", "skip_reason": "NUMBER_NOT_ALLOWED"}})
    r = client.get("/api/v1/campaign/c-rows/rows", headers=headers)
    assert r.status_code == 200, r.text
    rows = {row["state"]: row for row in r.json()}
    assert rows["queued"]["phone_number"] != "+919876500001"  # masked
    assert rows["skipped"]["skip_reason"] == "NUMBER_NOT_ALLOWED" and rows["skipped"]["contact_id"] == "ct1"


# --- dispatcher ----------------------------------------------------------------------------------


def _runs(n: int) -> list[dict[str, Any]]:
    return [{"queued_run_id": f"q{i}", "source_uuid": f"s{i}", "context_variables": {"phone_number": f"+9198765{i:05d}"}}
            for i in range(n)]


async def _run_batch(outcomes: list[Any], n: int, runs: list[dict[str, Any]] | None = None):
    campaign = {"campaign_id": "camp-1", "org_id": "org-1", "agent_id": "a1", "state": "running",
                "platform_telephony": True, "processed_rows": 0, "failed_rows": 0}
    fake_repo = MagicMock()
    fake_repo.get_campaign_by_id.return_value = campaign
    fake_repo.claim_queued_runs_for_processing.return_value = runs or _runs(n)
    dial = AsyncMock(side_effect=outcomes)
    with (
        patch.object(dispatcher_module, "repo", fake_repo),
        patch.object(dispatcher_module, "initiate_outbound_call", dial),
        patch.object(dispatcher_module.secure_gateway, "dial_contact", dial),
        patch.object(dispatcher_module.call_log_service, "update_call_log"),
        patch.object(dispatcher_module.shared_telephony, "campaign_heartbeat", AsyncMock()),
        patch.object(dispatcher_module.shared_telephony, "campaign_stopped", AsyncMock()) as stopped,
        patch.object(dispatcher_module, "SHARED_LINE_WAIT_SECONDS", 0.02),
        patch.object(dispatcher_module, "SHARED_LINE_POLL_SECONDS", 0.01),
        patch.object(CampaignCallDispatcher, "apply_rate_limit", AsyncMock()),
    ):
        count = await CampaignCallDispatcher().process_batch("camp-1")
    return count, fake_repo, dial, stopped


def _updates(fake_repo: MagicMock) -> dict[str, dict]:
    return {c.args[0]: c.kwargs for c in fake_repo.update_queued_run.call_args_list}


@pytest.mark.asyncio
async def test_a_shared_batch_dials_against_the_campaigns_lines():
    count, fake_repo, dial, _ = await _run_batch([{"call_id": "c0"}, {"call_id": "c1"}], 2)
    assert count == 2
    assert dial.await_args.kwargs["shared_campaign_id"] == "camp-1"
    assert "from_number" not in dial.await_args.kwargs  # no from-number pool
    assert _updates(fake_repo)["q0"]["state"] == "processed"


@pytest.mark.asyncio
async def test_vault_contacts_dial_through_the_gateway_on_the_shared_number():
    runs = [{"queued_run_id": "q0", "source_uuid": "s0", "context_variables": {"contact_id": "ct0"}}]
    count, _, dial, _ = await _run_batch([{"call_id": "c0"}], 1, runs)
    assert count == 1
    assert dial.await_args.args[2] == "ct0" and dial.await_args.kwargs["shared_campaign_id"] == "camp-1"


@pytest.mark.asyncio
async def test_a_number_not_allowed_is_skipped_with_the_reason():
    count, fake_repo, _, _ = await _run_batch([st.SandboxCallRefused(st.NUMBER_NOT_ALLOWED), {"call_id": "c1"}], 2)
    assert count == 1
    assert _updates(fake_repo)["q0"]["state"] == "skipped"
    assert _updates(fake_repo)["q0"]["skip_reason"] == "NUMBER_NOT_ALLOWED"


@pytest.mark.asyncio
async def test_out_of_minutes_pauses_until_the_reset_and_requeues_the_rest():
    count, fake_repo, dial, stopped = await _run_batch([{"call_id": "c0"}, st.SandboxCallRefused(st.DAILY_LIMIT)], 3)
    assert count == 1 and dial.await_count == 2
    paused = [c.kwargs for c in fake_repo.update_campaign.call_args_list if c.kwargs.get("state") == "paused"]
    assert paused and paused[0]["paused_reason"] == "sandbox_daily_limit" and paused[0]["resume_after"]
    stopped.assert_awaited_once_with("camp-1")
    fake_repo.return_processing_queued_runs_without_call.assert_called_once_with(["q1", "q2"])


@pytest.mark.asyncio
async def test_busy_lines_wait_then_hand_the_batch_back():
    count, fake_repo, dial, _ = await _run_batch([st.SandboxCallRefused(st.LINES_BUSY)] * 50, 3)
    assert count == 0 and dial.await_count > 1  # it waited and retried
    fake_repo.return_processing_queued_runs_without_call.assert_called_once_with(["q0", "q1", "q2"])


@pytest.mark.asyncio
async def test_a_phone_already_on_a_call_goes_back_to_the_queue():
    count, fake_repo, _, _ = await _run_batch([st.SandboxCallRefused(st.ALREADY_CALLING), {"call_id": "c1"}], 2)
    assert count == 1
    fake_repo.return_processing_queued_runs_without_call.assert_called_once_with(["q0"])


# --- start lock -----------------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_two_starts_at_once_only_one_runs():
    store = {
        "c1": {"campaign_id": "c1", "org_id": "o1", "state": "created"},
        "c2": {"campaign_id": "c2", "org_id": "o1", "state": "created"},
    }

    def check(org_id, campaign_id):
        if any(c["state"] == "syncing" and c["campaign_id"] != campaign_id for c in store.values()):
            from app.services.sandbox_limits import SandboxLimitError

            raise SandboxLimitError("One campaign can run at a time in the sandbox.", 409, "active_campaigns")

    def start(cid):
        async def go():
            await asyncio.sleep(0.05)  # widen the check-then-start window
            store[cid]["state"] = "syncing"
        return go

    with patch.object(sandbox_campaigns.sandbox_limits, "check_campaign_start", side_effect=check):
        results = await asyncio.gather(
            sandbox_campaigns.guarded_start("o1", store["c1"], start("c1")),
            sandbox_campaigns.guarded_start("o1", store["c2"], start("c2")),
            return_exceptions=True,
        )
    assert sum(isinstance(r, sandbox_campaigns.CampaignStartRefused) for r in results) == 1
    assert sorted(c["state"] for c in store.values()) == ["created", "syncing"]


def test_a_start_is_refused_while_another_holds_the_lock(client, secure_db, monkeypatch):
    headers = _member(secure_db, "sc5")
    monkeypatch.setattr(campaign_runner_service, "start_campaign", AsyncMock())
    secure_db["Campaigns"].insert_one(_campaign("c-new", "sc5", "created"))

    async def hold():
        r = aioredis.from_url(TEST_REDIS_URL, decode_responses=True)
        await r.set("sandbox:campaign:startlock:sc5", "other", ex=15)
        await r.aclose()

    asyncio.run(hold())
    assert client.post("/api/v1/campaign/c-new/start", headers=headers).status_code == 409


# --- auto-resume -----------------------------------------------------------------------------------


def _limit_paused(cid: str, org_id: str, resume_after: datetime, **extra) -> dict:
    fields = {"paused_reason": "sandbox_daily_limit", "resume_after": resume_after.isoformat(), **extra}
    return _campaign(cid, org_id, "paused", **fields)


def test_a_campaign_paused_for_the_day_resumes_after_the_reset(client, secure_db, monkeypatch):
    monkeypatch.setattr("app.services.campaign.runner.circuit_breaker.reset", AsyncMock())
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    secure_db["Campaigns"].insert_one(_limit_paused("c-day", "ar1", past))
    assert asyncio.run(sandbox_campaigns.resume_due_campaigns()) == ["c-day"]
    doc = secure_db["Campaigns"].find_one({"campaign_id": "c-day"})
    assert doc["state"] == "running" and not doc.get("paused_reason") and doc.get("resume_after") is None


def test_no_auto_resume_before_the_reset_or_for_a_manual_pause(client, secure_db):
    future = datetime.now(timezone.utc) + timedelta(hours=2)
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    secure_db["Campaigns"].insert_many(
        [_limit_paused("c-early", "ar2", future), _limit_paused("c-hand", "ar3", past, paused_reason="user")]
    )
    assert asyncio.run(sandbox_campaigns.resume_due_campaigns()) == []


def test_auto_resume_waits_while_another_campaign_runs(client, secure_db):
    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    secure_db["Campaigns"].insert_many([_limit_paused("c-day", "ar4", past), _campaign("c-run", "ar4", "running")])
    assert asyncio.run(sandbox_campaigns.resume_due_campaigns()) == []
    assert secure_db["Campaigns"].find_one({"campaign_id": "c-day"})["state"] == "paused"
