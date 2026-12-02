"""Request a callback for providers VoicEra doesn't provide: members ask, platform admins follow up."""

from __future__ import annotations

import csv
import io

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app import rbac
from app.auth import create_access_token
from app.config import get_settings, settings

BASE = "/api/v1/integrations/callback-requests"
ADMIN = "/api/v1/platform/callback-requests"
SARVAM = {"kind": "asr", "provider_id": "sarvam-x", "provider_name": "Sarvam X", "note": "We need Tamil.", "contact_phone": "+919876500044"}


@pytest.fixture
def client(vault_env, secure_db, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "PROVIDER_AUTH_ENCRYPTION_KEY", Fernet.generate_key().decode())
    get_settings.cache_clear()
    rbac.invalidate_cache()
    from app.services import callback_requests

    monkeypatch.setattr(callback_requests, "_ready", None)
    import app.main as main_module

    yield TestClient(main_module.app)
    rbac.invalidate_cache()


def _member(secure_db, org_id: str, role: str = "member", name: str = "Karnataka Agri") -> dict[str, str]:
    email = f"{role}@{org_id}.example"
    if not secure_db["Organizations"].find_one({"org_id": org_id}):
        secure_db["Organizations"].insert_one({"org_id": org_id, "name": name, "status": "active"})
    secure_db["Memberships"].insert_one({"email": email, "org_id": org_id, "role": role})
    return {"Authorization": f"Bearer {create_access_token({'sub': email, 'org_id': org_id, 'role': role})}"}


def _admin(secure_db) -> dict[str, str]:
    secure_db["Users"].insert_one({"email": "ops@voicera.example", "platform_role": "platform_admin"})
    return {"Authorization": f"Bearer {create_access_token({'sub': 'ops@voicera.example'})}"}


def test_any_member_can_ask_once_per_provider(client, secure_db):
    headers = _member(secure_db, "cb1")  # a Viewer: any signed-in member may ask
    assert client.post(BASE, json=SARVAM).status_code in (401, 403)
    first = client.post(BASE, json=SARVAM, headers=headers)
    assert first.status_code == 201, first.text
    body = first.json()
    assert set(body) == {"id", "status", "created_at"} and body["status"] == "new"
    again = client.post(BASE, json={**SARVAM, "note": "Still need it"}, headers=_member(secure_db, "cb1", role="admin"))
    assert again.status_code == 200 and again.json()["id"] == body["id"]
    stored = secure_db["CallbackRequests"].find_one({})
    assert stored["org_name"] == "Karnataka Agri" and stored["requested_by"] == "member@cb1.example"
    assert stored["contact_phone_masked"].endswith("0044") and stored["contact_phone_hash"]
    assert "9876500044" not in str(stored)
    mine = client.get(f"{BASE}/mine", headers=headers).json()
    assert [r["provider_id"] for r in mine] == ["sarvam-x"] and mine[0]["status"] == "new"
    # Another organisation's request is its own.
    other = _member(secure_db, "cb2", name="Other")
    assert client.post(BASE, json=SARVAM, headers=other).status_code == 201
    assert len(client.get(f"{BASE}/mine", headers=other).json()) == 1


def test_bad_input_is_refused(client, secure_db):
    headers = _member(secure_db, "cb3")
    assert client.post(BASE, json={**SARVAM, "kind": "video"}, headers=headers).status_code == 422
    assert client.post(BASE, json={**SARVAM, "note": "x" * 501}, headers=headers).status_code == 422
    bad = client.post(BASE, json={**SARVAM, "contact_phone": "call me"}, headers=headers)
    assert bad.status_code == 422 and "call me" not in bad.text
    assert client.post(BASE, json={**SARVAM, "contact_phone": None, "note": None}, headers=headers).status_code == 201


def test_a_closed_request_can_be_asked_again(client, secure_db):
    headers, admin = _member(secure_db, "cb4"), _admin(secure_db)
    first = client.post(BASE, json=SARVAM, headers=headers).json()
    assert client.patch(f"{ADMIN}/{first['id']}", json={"status": "closed"}, headers=admin).json()["status"] == "closed"
    again = client.post(BASE, json=SARVAM, headers=headers)
    assert again.status_code == 201 and again.json()["id"] != first["id"]


def test_only_platform_admins_reach_the_admin_routes(client, secure_db):
    headers = _member(secure_db, "cb5", role="super_admin")
    for path in (ADMIN, f"{ADMIN}/summary", f"{ADMIN}/export.csv"):
        assert client.get(path, headers=headers).status_code == 403
    assert client.patch(f"{ADMIN}/x", json={"status": "closed"}, headers=headers).status_code == 403


def test_admins_list_summarise_update_and_export(client, secure_db):
    admin = _admin(secure_db)
    a, b = _member(secure_db, "cb6", name="Agri"), _member(secure_db, "cb7", name="=Danger Org")
    client.post(BASE, json=SARVAM, headers=a)
    client.post(BASE, json={"kind": "telephony", "provider_id": "exotel", "provider_name": "Exotel", "note": None, "contact_phone": None}, headers=a)
    client.post(BASE, json=SARVAM, headers=b)
    listing = client.get(ADMIN, headers=admin).json()
    assert listing["total"] == 3 and listing["page"] == 1 and len(listing["items"]) == 3
    assert listing["items"][0]["created_at"] >= listing["items"][-1]["created_at"]
    assert "contact_phone_hash" not in listing["items"][0]
    assert client.get(ADMIN, params={"kind": "telephony"}, headers=admin).json()["total"] == 1
    assert client.get(ADMIN, params={"provider": "sarvam-x", "page_size": 1, "page": 2}, headers=admin).json()["items"][0]["provider_id"] == "sarvam-x"
    summary = client.get(f"{ADMIN}/summary", headers=admin).json()
    assert summary["total"] == 3 and summary["last_7_days"] == 3
    assert summary["by_kind"] == {"asr": 2, "tts": 0, "llm": 0, "telephony": 1}
    assert summary["by_provider"][0] == {"provider_id": "sarvam-x", "provider_name": "Sarvam X", "kind": "asr", "count": 2}
    assert len(summary["by_day"]) == 30 and summary["by_day"][-1]["count"] == 3
    request_id = listing["items"][0]["id"]
    updated = client.patch(f"{ADMIN}/{request_id}", json={"status": "contacted"}, headers=admin).json()
    assert updated["status"] == "contacted"
    assert client.get(ADMIN, params={"status": "contacted"}, headers=admin).json()["total"] == 1
    assert client.patch(f"{ADMIN}/{request_id}", json={"status": "lost"}, headers=admin).status_code == 422
    assert client.patch(f"{ADMIN}/nope", json={"status": "closed"}, headers=admin).status_code == 404
    export = client.get(f"{ADMIN}/export.csv", headers=admin)
    assert export.status_code == 200 and export.headers["content-type"].startswith("text/csv")
    assert export.content.startswith(b"\xef\xbb\xbf")
    rows = list(csv.reader(io.StringIO(export.content.decode("utf-8-sig"))))
    assert rows[0] == ["date", "organisation", "requested by", "kind", "provider", "note", "status"]
    assert len(rows) == 4 and {r[4] for r in rows[1:]} == {"Sarvam X", "Exotel"}
    assert "'=Danger Org" in {r[1] for r in rows[1:]}  # no spreadsheet formulas
    assert "9876500044" not in export.text
