"""Visitor allowances on the public builder (app/services/try_allowance.py):
browser tries with a cooldown, one answered phone call for life, failed-dial
retries, signed-in callers skipping them, drafts carried into the account,
and the transcript of a preview phone call."""

from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timedelta, timezone


from app.auth import create_access_token
from app.config import settings
from app.services import auth_service, try_agent, try_allowance
from test_try_agent import API_KEY, EN, VISITOR, _ip, client, fake_llm, phone, stack  # noqa: F401 - fixtures

PREPARE = "/api/v1/try/prepare"


def _v() -> str:
    return str(uuid.uuid4())


def _h(visitor: str | None = None, ip: int = 1, **extra: str) -> dict[str, str]:
    headers = {**_ip(ip), **extra}
    if visitor:
        headers["X-Try-Visitor"] = visitor
    return headers


def _prep(client, visitor=None, ip=1, delivery=None, body=None, headers=None):
    payload = dict(body or EN)
    if delivery:
        payload["delivery"] = delivery
    return client.post(PREPARE, json=payload, headers={**_h(visitor, ip), **(headers or {})})


def _member(secure_db, org_id="ws10", email="o@ws10.example", role="super_admin") -> dict[str, str]:
    if not secure_db["Organizations"].find_one({"org_id": org_id}):
        secure_db["Organizations"].insert_one({"org_id": org_id, "name": "WS", "status": "active"})
    secure_db["Memberships"].insert_one({"email": email, "org_id": org_id, "role": role})
    token = create_access_token({"sub": email, "org_id": org_id, "role": role})
    return {"Authorization": f"Bearer {token}"}


def _dial(client, prep, visitor, number=VISITOR, ip=1):
    return client.post(
        "/api/v1/try/phone",
        json={"agent_id": prep["agent_id"], "preview_token": prep["preview_token"], "phone": number},
        headers=_h(visitor, ip),
    )


def _status(client, prep, call_id, visitor, ip=1, headers=None):
    return client.post(
        "/api/v1/try/phone/status",
        json={"agent_id": prep["agent_id"], "preview_token": prep["preview_token"], "call_id": call_id},
        headers={**_h(visitor, ip), **(headers or {})},
    )


# --- browser tries -------------------------------------------------------------------------


def test_a_new_visitor_has_four_browser_tries_and_one_phone_call(client):
    body = client.get("/api/v1/try/allowance", headers=_h(_v())).json()
    assert body == {
        "browser": {"limit": 4, "used": 0, "left": 4, "resets_at": None},
        "phone": {"limit": 1, "used": 0, "left": 1, "retries_left": 3},
    }


def test_four_browser_agents_then_locked_for_a_day(client, secure_db, fake_llm, stack):
    me = _v()
    for n in range(1, 5):
        r = _prep(client, me)
        assert r.status_code == 200, r.text
        assert r.json()["allowance"]["browser"]["used"] == n and r.json()["allowance"]["browser"]["left"] == 4 - n
    assert r.json()["allowance"]["browser"]["resets_at"]
    fifth = _prep(client, me)
    assert fifth.status_code == 429
    detail = fifth.json()["detail"]
    assert detail["code"] == "browser_tries_used" and detail["message"] and detail["resets_at"]
    resets = datetime.fromisoformat(detail["resets_at"])
    assert timedelta(hours=23, minutes=59) < resets - datetime.now(timezone.utc) <= timedelta(hours=24)
    allowance = client.get("/api/v1/try/allowance", headers=_h(me)).json()["browser"]
    assert allowance == {"limit": 4, "used": 4, "left": 0, "resets_at": detail["resets_at"]}
    # Another browser on the same network still has its own tries.
    assert _prep(client, _v()).status_code == 200
    # Only keyed hashes are stored.
    assert me not in str(list(secure_db["TryAllowances"].find())) and "203.0.113" not in str(list(secure_db["TryAllowances"].find()))


def test_when_the_lock_passes_the_count_starts_again(client, secure_db, fake_llm, stack):
    me = _v()
    for _ in range(4):
        assert _prep(client, me).status_code == 200
    assert _prep(client, me).status_code == 429
    past = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
    secure_db["TryAllowances"].update_many({"locked_until": {"$ne": None}}, {"$set": {"locked_until": past}})
    assert client.get("/api/v1/try/allowance", headers=_h(me)).json()["browser"]["left"] == 4
    r = _prep(client, me)
    assert r.status_code == 200 and r.json()["allowance"]["browser"] == {"limit": 4, "used": 1, "left": 3, "resets_at": None}


def test_the_network_cap_backs_up_the_visitor_cap(client, fake_llm, stack, monkeypatch):
    monkeypatch.setattr(settings, "TRY_BROWSER_TRIES_PER_IP", 5)
    a, b = _v(), _v()
    assert all(_prep(client, a, ip=7).status_code == 200 for _ in range(4))
    assert _prep(client, b, ip=7).status_code == 200  # the network's 5th
    blocked = _prep(client, b, ip=7)
    assert blocked.status_code == 429 and blocked.json()["detail"]["code"] == "browser_tries_used"
    # The stricter of visitor and network shows.
    assert client.get("/api/v1/try/allowance", headers=_h(b, ip=7)).json()["browser"]["left"] == 0
    assert _prep(client, b, ip=8).status_code == 200


def test_without_the_header_the_network_is_the_visitor(client, fake_llm, stack):
    assert all(_prep(client, None, ip=9).status_code == 200 for _ in range(4))
    assert _prep(client, None, ip=9).status_code == 429
    assert _prep(client, "not-a-uuid", ip=9).status_code == 429  # an invalid id is ignored


def test_a_try_is_given_back_when_the_agent_cant_be_made(client, fake_llm, monkeypatch):
    def none(language, usable, **kw):
        raise try_agent.try_stack.StackError("none")

    me = _v()
    monkeypatch.setattr(try_agent.try_stack, "build_models", none)
    assert _prep(client, me).status_code == 503
    assert client.get("/api/v1/try/allowance", headers=_h(me)).json()["browser"]["used"] == 0


def test_browser_tries_can_be_switched_off(client, fake_llm, stack, monkeypatch):
    monkeypatch.setattr(settings, "TRY_BROWSER_TRIES", 0)
    monkeypatch.setattr(settings, "TRY_BROWSER_TRIES_PER_IP", 0)
    me = _v()
    assert {_prep(client, me).status_code for _ in range(6)} == {200}
    assert client.get("/api/v1/try/allowance", headers=_h(me)).json()["browser"] == {
        "limit": None, "used": 0, "left": None, "resets_at": None
    }


def test_signed_in_requests_skip_visitor_allowances(client, secure_db, fake_llm, stack):
    headers = _member(secure_db)
    me = _v()
    for _ in range(6):
        r = _prep(client, me, headers=headers)
        assert r.status_code == 200 and r.json()["allowance"] is None
    assert secure_db["TryAllowances"].count_documents({}) == 0 and secure_db["TryDrafts"].count_documents({}) == 0
    # An invalid token, or one for someone no longer a member, is a signed-out visitor.
    bad = _prep(client, me, headers={"Authorization": "Bearer nope"})
    assert bad.status_code == 200 and bad.json()["allowance"]["browser"]["used"] == 1
    gone = create_access_token({"sub": "left@ws10.example", "org_id": "ws10", "role": "member"})
    assert _prep(client, me, headers={"Authorization": f"Bearer {gone}"}).json()["allowance"]["browser"]["used"] == 2


# --- an edited greeting re-prepares the same agent ----------------------------------------------


def test_replacing_the_same_agent_uses_no_try_and_updates_its_draft(client, secure_db, fake_llm, stack):
    me = _v()
    first = _prep(client, me).json()
    replaces = {"agent_id": first["agent_id"], "preview_token": first["preview_token"]}
    body = {**EN, "greeting": "Hi farmers. What do you need?", "replaces": replaces}
    second = _prep(client, me, body=body)
    assert second.status_code == 200, second.text
    assert second.json()["allowance"]["browser"]["used"] == 1
    drafts = list(secure_db["TryDrafts"].find())
    assert len(drafts) == 1 and drafts[0]["greeting"] == "Hi farmers. What do you need?"
    # The new agent carries the same draft, so it can be replaced again.
    third = _prep(client, me, body={**body, "greeting": "Hello again.", "replaces": {
        "agent_id": second.json()["agent_id"], "preview_token": second.json()["preview_token"]}})
    assert third.json()["allowance"]["browser"]["used"] == 1
    assert [d["greeting"] for d in secure_db["TryDrafts"].find()] == ["Hello again."]


def test_replacing_someone_elses_or_an_expired_agent_counts_as_new(client, secure_db, fake_llm, stack):
    me, other = _v(), _v()
    theirs = _prep(client, other).json()
    r = _prep(client, me, body={**EN, "replaces": {"agent_id": theirs["agent_id"], "preview_token": theirs["preview_token"]}})
    assert r.json()["allowance"]["browser"]["used"] == 1
    mine = r.json()
    wrong_delivery = _prep(client, me, delivery="phone", body={**EN, "replaces": {"agent_id": mine["agent_id"], "preview_token": mine["preview_token"]}})
    assert wrong_delivery.status_code == 200
    secure_db["Agents"].update_one({"agent_id": mine["agent_id"]}, {"$set": {"try_preview.expires_at": "2000-01-01T00:00:00+00:00"}})
    expired = _prep(client, me, body={**EN, "replaces": {"agent_id": mine["agent_id"], "preview_token": mine["preview_token"]}})
    assert expired.json()["allowance"]["browser"]["used"] == 2
    assert secure_db["TryDrafts"].count_documents({}) == 4  # theirs, mine, the phone one, the new one


# --- phone calls -----------------------------------------------------------------------------


def test_a_phone_agent_uses_no_browser_try(client, fake_llm, stack, phone):
    me = _v()
    r = _prep(client, me, delivery="phone")
    assert r.status_code == 200 and r.json()["allowance"]["browser"]["used"] == 0


def test_an_answered_call_is_the_free_call_for_life(client, secure_db, fake_llm, stack, phone):
    me = _v()
    prep = _prep(client, me, delivery="phone").json()
    call_id = _dial(client, prep, me).json()["call_id"]
    ringing = _status(client, prep, call_id, me).json()
    assert ringing["counted"] is False and ringing["allowance"]["phone"]["left"] == 1
    secure_db["CallLogs"].update_one({"call_id": call_id}, {"$set": {"status": "in_progress"}})
    live = _status(client, prep, call_id, me).json()
    assert live["counted"] is True and live["allowance"]["phone"] == {"limit": 1, "used": 1, "left": 0, "retries_left": 3}
    # A year later it is still used: dial records never expire.
    old = (datetime.now(timezone.utc) - timedelta(days=400)).isoformat()
    secure_db["TryPhoneDials"].update_many({}, {"$set": {"created_at": old}})
    assert all("expireAfterSeconds" not in ix for ix in secure_db["TryPhoneDials"].index_information().values())
    blocked = _prep(client, me, delivery="phone")
    assert blocked.status_code == 403 and blocked.json()["detail"] == {
        "code": "phone_call_used", "message": blocked.json()["detail"]["message"], "resets_at": None
    }
    assert _dial(client, prep, me, number="+919876500033").json()["detail"]["code"] == "phone_call_used"
    # The same number from another browser and network: used too.
    assert _dial(client, prep, _v(), ip=40).json()["detail"]["code"] == "phone_call_used"


def test_a_call_nobody_answers_uses_nothing_but_counts_as_a_retry(client, secure_db, fake_llm, stack, phone):
    me = _v()
    prep = _prep(client, me, delivery="phone").json()
    call_id = _dial(client, prep, me).json()["call_id"]
    secure_db["CallLogs"].update_one(
        {"call_id": call_id},
        {"$set": {"status": "completed", "call_response": "no_answer", "end_time_utc": datetime.now(timezone.utc).isoformat(), "duration": 31.0}},
    )
    done = _status(client, prep, call_id, me).json()
    assert done["ended"] is True and done["answered"] is False and done["counted"] is False
    assert done["allowance"]["phone"] == {"limit": 1, "used": 0, "left": 1, "retries_left": 2}
    assert _dial(client, prep, me).status_code == 200


def test_three_failed_dials_a_day_then_wait_until_tomorrow(client, secure_db, fake_llm, stack, phone):
    me = _v()
    prep = _prep(client, me, delivery="phone").json()
    # The provider refusing the dial is a failed dial too.
    phone.side_effect = lambda provider, **kw: {"status": "error", "message": "lines busy"}
    assert _dial(client, prep, me).status_code == 502
    phone.side_effect = lambda provider, **kw: {"status": "success", "call_uuid": f"sid-{uuid.uuid4().hex[:6]}"}
    for _ in range(2):
        call_id = _dial(client, prep, me).json()["call_id"]
        secure_db["CallLogs"].update_one({"call_id": call_id}, {"$set": {"call_response": "busy", "end_time_utc": datetime.now(timezone.utc).isoformat()}})
    fourth = _dial(client, prep, me)
    assert fourth.status_code == 429
    detail = fourth.json()["detail"]
    assert detail["code"] == "phone_retries_used" and detail["resets_at"]
    from app.services import sandbox_limits

    assert detail["resets_at"] == (sandbox_limits.day_start() + timedelta(days=1)).isoformat()
    assert client.get("/api/v1/try/allowance", headers=_h(me)).json()["phone"] == {"limit": 1, "used": 0, "left": 1, "retries_left": 0}
    # Yesterday's failures don't count today.
    yesterday = (sandbox_limits.day_start() - timedelta(hours=1)).isoformat()
    secure_db["TryPhoneDials"].update_many({}, {"$set": {"created_at": yesterday}})
    assert _dial(client, prep, me).status_code == 200


def test_one_dial_at_a_time_per_number_and_stale_dials_fail(client, secure_db, fake_llm, stack, phone):
    me = _v()
    prep = _prep(client, me, delivery="phone").json()
    assert _dial(client, prep, me).status_code == 200
    other = _dial(client, prep, _v(), ip=50)
    assert other.status_code == 409 and other.json()["detail"]["code"] == "already_calling"
    # Nobody ever reported back on it: after 10 minutes it is a failed dial.
    stale = (datetime.now(timezone.utc) - timedelta(minutes=11)).isoformat()
    secure_db["TryPhoneDials"].update_many({}, {"$set": {"created_at": stale}})
    from app.services import sandbox_limits

    today = stale >= sandbox_limits.day_start().isoformat()
    assert client.get("/api/v1/try/allowance", headers=_h(me)).json()["phone"]["retries_left"] == (2 if today else 3)
    assert secure_db["TryPhoneDials"].find_one({})["state"] == "failed"
    assert _dial(client, prep, me).status_code == 200


def test_network_cap_on_answered_phone_calls(client, secure_db, fake_llm, stack, phone, monkeypatch):
    monkeypatch.setattr(settings, "TRY_PHONE_CALLS_PER_IP", 2)
    prep = _prep(client, _v(), delivery="phone").json()
    for n in range(2):
        visitor = _v()
        call_id = _dial(client, prep, visitor, number=f"+91987650010{n}", ip=60).json()["call_id"]
        secure_db["CallLogs"].update_one({"call_id": call_id}, {"$set": {"call_response": "answered"}})
    third = _dial(client, prep, _v(), number="+919876500109", ip=60)
    assert third.status_code == 403 and third.json()["detail"]["code"] == "phone_call_used"


def test_a_signed_in_builder_on_the_public_phone_route_is_billed_not_counted(client, secure_db, fake_llm, stack, phone):
    headers = _member(secure_db, "ws11", "o@ws11.example")
    prep = _prep(client, _v(), delivery="phone").json()
    for _ in range(2):
        r = client.post(
            "/api/v1/try/phone",
            json={"agent_id": prep["agent_id"], "preview_token": prep["preview_token"], "phone": VISITOR},
            headers={**_ip(1), **headers},
        )
        assert r.status_code == 200, r.text
        secure_db["CallLogs"].update_one({"call_id": r.json()["call_id"]}, {"$set": {"call_response": "answered"}})
    assert secure_db["TryPhoneDials"].count_documents({}) == 0
    assert secure_db["CallLogs"].count_documents({"billed_org_id": "ws11"}) == 2


# --- the transcript of a preview phone call --------------------------------------------------


def _event(client, prep, call_id, name, **args):
    return client.post(
        "/api/v1/try/runtime/tool",
        json={"org_id": try_agent.PREVIEW_ORG_ID, "agent_id": prep["agent_id"], "call_id": call_id, "name": name, "args": args},
        headers={"X-API-Key": API_KEY},
    )


def test_the_runtime_reports_answer_and_turns_and_status_returns_the_transcript(client, secure_db, fake_llm, stack, phone):
    me = _v()
    prep = _prep(client, me, delivery="phone").json()
    call_id = _dial(client, prep, me).json()["call_id"]
    assert _event(client, prep, call_id, "call_answered").json() == {"ok": True}
    live = _status(client, prep, call_id, me).json()
    assert live["counted"] is True and live["answered"] is True and live["transcript"] == []  # only once it's over
    _event(client, prep, call_id, "transcript", role="assistant", text="Hello, this is the farmers' helpline.")
    _event(client, prep, call_id, "transcript", role="user", text="My number is 9876501234, check my PM-KISAN")
    secure_db["CallLogs"].update_one(
        {"call_id": call_id}, {"$set": {"status": "completed", "end_time_utc": datetime.now(timezone.utc).isoformat(), "duration": 40.0}}
    )
    done = _status(client, prep, call_id, me).json()
    assert done["transcript"][0] == {"role": "agent", "text": "Hello, this is the farmers' helpline."}
    assert done["transcript"][1]["role"] == "user" and "PM-KISAN" in done["transcript"][1]["text"]
    assert "9876501234" not in str(list(secure_db["CallLogs"].find()))
    # Only preview calls report here; and the log goes with the preview agent.
    refused = client.post(
        "/api/v1/try/runtime/tool",
        json={"org_id": "ws99", "agent_id": prep["agent_id"], "call_id": call_id, "name": "transcript", "args": {"role": "user", "text": "x"}},
        headers={"X-API-Key": API_KEY},
    )
    assert "error" in refused.json()
    secure_db["Agents"].update_one({"agent_id": prep["agent_id"]}, {"$set": {"try_preview.expires_at": "2000-01-01T00:00:00+00:00"}})
    try_agent._sweep_expired()
    assert secure_db["CallLogs"].count_documents({"call_id": call_id}) == 0


def test_workspace_phone_status_has_a_transcript_but_no_allowance(client, secure_db, fake_llm, stack, phone):
    headers = _member(secure_db, "ws12", "o@ws12.example")
    prep = _prep(client, None, delivery="phone", headers=headers).json()
    r = client.post(
        "/api/v1/try/phone/workspace",
        json={"agent_id": prep["agent_id"], "preview_token": prep["preview_token"], "phone": VISITOR},
        headers={**_ip(1), **headers},
    )
    call_id = r.json()["call_id"]
    _event(client, prep, call_id, "transcript", role="agent", text="Hello.")
    secure_db["CallLogs"].update_one({"call_id": call_id}, {"$set": {"status": "completed", "end_time_utc": datetime.now(timezone.utc).isoformat()}})
    done = _status(client, prep, call_id, None, headers=headers).json()
    assert done["counted"] is False and done["allowance"] is None and done["transcript"] == [{"role": "agent", "text": "Hello."}]


# --- carrying a visitor's agents into the account ----------------------------------------------


def _workspace(secure_db, org_id="ws13", email="o@ws13.example") -> dict[str, str]:
    headers = _member(secure_db, org_id, email)
    auth_service.upsert_provider_auth(org_id, "openai", {"api_key": "sk-test-0000000000000000000000000000000000"})
    return headers


def test_claim_creates_every_visitor_agent_once(client, secure_db, fake_llm, stack, phone):
    me = _v()
    _prep(client, me)
    _prep(client, me, body={**EN, "greeting": "Hi there. How can I help?"})
    _prep(client, me, delivery="phone")
    _prep(client, _v())  # someone else's
    headers = _workspace(secure_db)
    assert client.post("/api/v1/try/claim", headers=_h(me)).status_code in (401, 403)
    r = client.post("/api/v1/try/claim", headers={**_h(me), **headers})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["failed"] == 0 and len(body["saved"]) == 3 and all(s["agent_id"] and s["name"] for s in body["saved"])
    assert secure_db["Agents"].count_documents({"org_id": "ws13"}) == 3
    greetings = [a["config"]["prompts"]["greeting_message"] for a in secure_db["Agents"].find({"org_id": "ws13"})]
    assert any(g.startswith("Hi there.") for g in greetings)
    assert client.post("/api/v1/try/claim", headers={**_h(me), **headers}).json() == {"saved": [], "failed": 0}
    # Without the browser's id nothing is claimed (the network could hold other people's agents).
    assert client.post("/api/v1/try/claim", headers={**_ip(1), **headers}).json() == {"saved": [], "failed": 0}


def test_concurrent_claims_never_duplicate(client, secure_db, fake_llm, stack):
    me = _v()
    for _ in range(3):
        _prep(client, me)
    _workspace(secure_db, "ws14", "o@ws14.example")
    visitor = try_allowance.visitor_for(me, "203.0.113.1")

    async def both():
        return await asyncio.gather(
            try_agent.claim_drafts("ws14", "o@ws14.example", visitor), try_agent.claim_drafts("ws14", "o@ws14.example", visitor)
        )

    first, second = asyncio.run(both())
    assert len(first["saved"]) + len(second["saved"]) == 3
    assert secure_db["Agents"].count_documents({"org_id": "ws14"}) == 3


def test_a_draft_that_fails_is_left_for_a_later_claim(client, secure_db, fake_llm, stack, monkeypatch):
    me = _v()
    _prep(client, me)
    headers = _member(secure_db, "ws15", "o@ws15.example")

    def none(language, usable, **kw):
        raise try_agent.try_stack.StackError("No voice provider")

    monkeypatch.setattr(try_agent.try_stack, "build_models", none)
    r = client.post("/api/v1/try/claim", headers={**_h(me), **headers}).json()
    assert r == {"saved": [], "failed": 1}
    assert secure_db["TryDrafts"].find_one({})["claimed_org_id"] is None


def test_drafts_expire_after_thirty_days(client, secure_db, fake_llm, stack):
    _prep(client, _v())
    ttl = [ix for ix in secure_db["TryDrafts"].index_information().values() if "expireAfterSeconds" in ix]
    assert ttl and ttl[0]["expireAfterSeconds"] == 30 * 86400
    draft = secure_db["TryDrafts"].find_one({})
    assert set(draft) >= {"visitor_key", "delivery", "answers", "greeting", "name", "created_at", "claimed_org_id"}
    assert draft["claimed_org_id"] is None and " · " in draft["name"] and draft["delivery"] == "browser"
