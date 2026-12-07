"""Sandbox usage limits (app/services/sandbox_limits.py): organisations per IP,
daily test minutes, simultaneous calls, knowledge PDFs and the limits endpoint."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app import rbac
from app.auth import create_access_token
from app.config import get_settings, settings
from app.services import sandbox_limits, web_call_service
from app.services.secure import contact_lists

PASSWORD = "Sandbox#2026"


@pytest.fixture
def client(vault_env, secure_db, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "PROVIDER_AUTH_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", True)
    get_settings.cache_clear()
    rbac.invalidate_cache()
    import app.main as main_module

    yield TestClient(main_module.app)
    rbac.invalidate_cache()


def _signup(client: TestClient, n: int, ip: str):
    return client.post(
        "/api/v1/users/signup",
        json={"email": f"owner{n}@example.org", "password": PASSWORD, "organisation_name": f"Org {n}", "name": "Owner"},
        headers={"X-Forwarded-For": ip},
    )


def _org(secure_db, org_id: str = "sb01") -> dict[str, str]:
    secure_db["Organizations"].insert_one({"org_id": org_id, "name": "Sandbox org", "status": "active"})
    secure_db["Memberships"].insert_one({"email": f"o@{org_id}.example", "org_id": org_id, "role": "super_admin"})
    token = create_access_token({"sub": f"o@{org_id}.example", "org_id": org_id, "role": "super_admin"})
    return {"Authorization": f"Bearer {token}"}


def _call(secure_db, org_id: str, *, start: datetime, seconds: float | None, ended: bool = True, **extra) -> None:
    """A call log; a browser (web) call unless ``call_type`` says otherwise."""
    end = start + timedelta(seconds=seconds or 0)
    secure_db["CallLogs"].insert_one(
        {
            "call_id": f"c-{secure_db['CallLogs'].count_documents({})}",
            "org_id": org_id,
            "agent_id": "a1",
            "call_type": "web",
            "status": "completed" if ended else "in_progress",
            "start_time_utc": start.isoformat(),
            "end_time_utc": end.isoformat() if ended else None,
            "duration": seconds if ended else None,
            **extra,
        }
    )


def _web_agent(secure_db, org_id: str) -> None:
    secure_db["Agents"].insert_one({"org_id": org_id, "agent_id": "a1", "name": "Agent", "agent_category": "websocket"})


# --- organisations per IP --------------------------------------------------------------


def test_two_organisations_per_ip_then_refused(client, secure_db):
    assert _signup(client, 1, "198.51.100.7").status_code == 201
    assert _signup(client, 2, "198.51.100.7").status_code == 201
    third = _signup(client, 3, "198.51.100.7")
    assert third.status_code == 429 and "2 organisations" in third.json()["detail"]
    assert secure_db["Users"].find_one({"email": "owner3@example.org"}) is None
    assert _signup(client, 4, "198.51.100.8").status_code == 201


def test_signup_ip_is_kept_as_a_keyed_hash_only(client, secure_db):
    org_id = _signup(client, 1, "198.51.100.9").json()["org_id"]
    org = secure_db["Organizations"].find_one({"org_id": org_id})
    assert org["signup_ip_hash"] == sandbox_limits.ip_hash("198.51.100.9")
    assert "198.51.100.9" not in str(org)


def test_no_organisation_limit_when_sandbox_limits_are_off(client, monkeypatch):
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", False)
    codes = [_signup(client, n, "198.51.100.10").status_code for n in range(1, 4)]
    assert codes == [201, 201, 201]


# --- test minutes and concurrency --------------------------------------------------------


def test_the_day_starts_at_midnight_india_time(monkeypatch):
    monkeypatch.setattr(settings, "SANDBOX_DAY_UTC_OFFSET_MINUTES", 330)
    # 20:00 UTC on 1 Dec is 01:30 IST on 2 Dec, so the day began at 18:30 UTC on 1 Dec.
    assert sandbox_limits.day_start(datetime(2026, 12, 1, 20, 0, tzinfo=timezone.utc)) == datetime(
        2026, 12, 1, 18, 30, tzinfo=timezone.utc
    )
    # 10:00 UTC on 1 Dec is 15:30 IST on 1 Dec: the day began at 18:30 UTC on 30 Nov.
    assert sandbox_limits.day_start(datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)) == datetime(
        2026, 11, 30, 18, 30, tzinfo=timezone.utc
    )


def test_calls_stop_once_todays_minutes_are_used(client, secure_db, monkeypatch):
    monkeypatch.setattr(settings, "SANDBOX_TEST_MINUTES_PER_DAY", 250)
    _web_agent(secure_db, "sb02")
    now = datetime.now(timezone.utc)
    _call(secure_db, "sb02", start=now - timedelta(days=2), seconds=300 * 60)  # an earlier day: not counted
    _call(secure_db, "sb02", start=sandbox_limits.day_start() + timedelta(seconds=1), seconds=249 * 60)
    assert web_call_service.register_web_call("sb02", "a1")["call_id"]  # 249 used, and this one now runs
    secure_db["CallLogs"].update_many({"org_id": "sb02", "end_time_utc": None}, {"$set": {"end_time_utc": now.isoformat(), "duration": 61.0, "status": "completed"}})
    with pytest.raises(web_call_service.WebCallError) as refused:
        web_call_service.register_web_call("sb02", "a1")
    assert refused.value.status_code == 429 and "250 browser test minutes" in refused.value.message


def test_at_most_five_calls_at_once_except_for_campaign_slots(client, secure_db, monkeypatch):
    monkeypatch.setattr(settings, "DEFAULT_ORG_CONCURRENCY_LIMIT", 10)  # not used while sandbox limits are on
    now = datetime.now(timezone.utc)
    for _ in range(5):
        _call(secure_db, "sb03", start=now - timedelta(minutes=1), seconds=None, ended=False)
    _call(secure_db, "sb03", start=now - timedelta(hours=5), seconds=None, ended=False)  # stale: ignored
    assert sandbox_limits.active_calls("sb03") == 5
    with pytest.raises(sandbox_limits.SandboxLimitError, match="5 calls are already running"):
        sandbox_limits.check_call_start("sb03")
    sandbox_limits.check_call_start("sb03", concurrency=False)  # the campaign dispatcher holds its own slot


def test_running_calls_count_towards_todays_minutes(client, secure_db):
    _call(secure_db, "sb04", start=datetime.now(timezone.utc) - timedelta(minutes=3), seconds=None, ended=False)
    assert 170 < sandbox_limits.browser_seconds_today("sb04") < 200


def test_builder_test_calls_billed_to_a_workspace_count_for_it(client, secure_db):
    _call(secure_db, "voicera-preview", start=sandbox_limits.day_start() + timedelta(seconds=5), seconds=120, billed_org_id="sb05")
    assert sandbox_limits.browser_seconds_today("sb05") == 120
    sandbox_limits.check_call_start("voicera-preview")  # the public preview is exempt


# --- knowledge base and contact lists ----------------------------------------------------


class _Page:
    def __init__(self, text: str) -> None:
        self._text = text

    def extract_text(self) -> str:
        return self._text


class _Reader:
    text = ""

    def __init__(self, _stream) -> None:
        self.is_encrypted = False
        self.pages = [_Page(self.text)]


def test_knowledge_pdfs_must_be_english(monkeypatch):
    import pypdf

    _Reader.text = "राशन कार्ड के लिए आवेदन तालुक कार्यालय में जमा करें और तीस दिनों में कार्ड मिलेगा।" * 2
    monkeypatch.setattr(pypdf, "PdfReader", _Reader)
    with pytest.raises(sandbox_limits.SandboxLimitError, match="English PDFs only"):
        sandbox_limits.check_kb_pdf(b"%PDF")
    _Reader.text = "Ration cards are issued within thirty days of a complete application."
    sandbox_limits.check_kb_pdf(b"%PDF")


def test_contact_lists_follow_the_sandbox_size(monkeypatch):
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", True)
    assert contact_lists.max_file_bytes() == 5 * 1024 * 1024
    with pytest.raises(contact_lists.ContactListError, match="5 MB maximum"):
        contact_lists.read_rows("big.csv", b"phone_number\n" + b"9" * (5 * 1024 * 1024))
    monkeypatch.setattr(settings, "SANDBOX_LIMITS_ENABLED", False)
    assert contact_lists.max_file_bytes() == contact_lists.MAX_FILE_BYTES


# --- the limits page --------------------------------------------------------------------


def test_limits_endpoint_shows_every_limit_with_this_workspaces_use(client, secure_db):
    headers = _org(secure_db, "sb06")
    secure_db["Agents"].insert_many(
        [{"org_id": "sb06", "agent_id": "x1"}, {"org_id": "sb06", "agent_id": "x2"}, {"org_id": "sb06", "agent_id": "x3", "archived": True}]
    )
    _call(secure_db, "sb06", start=sandbox_limits.day_start() + timedelta(seconds=5), seconds=90)
    assert client.get("/api/v1/sandbox/limits").status_code in (401, 403)
    body = client.get("/api/v1/sandbox/limits", headers=headers).json()
    assert body["organisations"]["limit"] == 2
    assert body["agents"] == {"limit": None, "used": 2}
    assert body["test_minutes"]["limit"] == 180 and body["test_minutes"]["used"] == 1.5
    assert body["phone_minutes"]["limit"] == 60 and body["phone_minutes"]["used"] == 0  # a browser call
    assert body["phone_minutes"]["resets_at"] == body["test_minutes"]["resets_at"]
    assert body["concurrency"] == {"limit": 5, "used": 0}
    assert body["campaigns"] == {"running": 0, "limit": 1, "max_numbers": 10}
    assert body["call_max_seconds"] == 180 and body["enabled"] is True
    assert body["languages"] == "11"
    assert body["knowledge_base"]["max_mb"] == 25 and body["knowledge_base"]["language"] == "English"
    assert body["contact_lists"]["max_mb"] == 5


def test_limits_endpoint_lists_the_providers_the_platform_lends(client, secure_db, monkeypatch):
    """Integrations shows these under "Provided by your sandbox": ids only, no keys."""
    from app.services import auth_service

    headers = _org(secure_db, "sb07")
    monkeypatch.setattr(auth_service, "lent_providers", lambda: {"openai_compatible", "openai"})
    body = client.get("/api/v1/sandbox/limits", headers=headers).json()
    assert body["lent_providers"] == ["openai", "openai_compatible"]
