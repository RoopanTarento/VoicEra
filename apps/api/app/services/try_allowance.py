"""Visitor allowances on the public builder (signed-out visitors only).

Who a visitor is: the browser sends ``X-Try-Visitor: <uuid4>`` (random per
browser, kept in localStorage). Only a keyed hash of it is stored. Without a
valid header the visitor is their network (the IP's keyed hash). Signed-in
requests never reach this module's counters.

Browser test agents (``TryAllowances``):
  TRY_BROWSER_TRIES per visitor and TRY_BROWSER_TRIES_PER_IP per network. A try
  is used when a browser agent is prepared. Using the last one locks the key for
  TRY_BROWSER_RESET_HOURS from that moment; when the lock passes the count
  starts again at 0 (a cooldown from exhaustion, not a rolling window).

Phone test calls (``TryPhoneDials``, kept for life: no TTL):
  TRY_FREE_PHONE_CALLS answered calls per visitor and per phone number, and
  TRY_PHONE_CALLS_PER_IP per network. A dial counts only once it is answered.
  A dial that ends unanswered (no answer, busy, failed, refused by the provider)
  uses nothing but is a failed dial: at most TRY_PHONE_FAILED_PER_DAY per visitor
  per India day. One dial at a time per number (and per visitor). A dial still
  "dialing" after STALE_DIAL counts as failed.

Drafts (``TryDrafts``, TTL TRY_DRAFT_DAYS): every agent a signed-out visitor
prepares, so ``POST /try/claim`` can carry them into the account they sign up for.

Numbers and IPs are never stored: only keyed hashes (``try_agent._keyed``).
"""

from __future__ import annotations

import logging
import re
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Awaitable, Callable

from pymongo import ReturnDocument

from app.config import settings
from app.database import get_database
from app.services.try_agent import TryError, _keyed

logger = logging.getLogger(__name__)

VISITOR_HEADER = "X-Try-Visitor"
BROWSER = "TryAllowances"
DIALS = "TryPhoneDials"
DRAFTS = "TryDrafts"
STALE_DIAL = timedelta(minutes=10)
MAX_CLAIM = 20

_UUID4 = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", re.I)
# CallLog outcomes that mean the phone never connected.
_UNANSWERED = ("no_answer", "no-answer", "busy", "failed", "cancelled", "canceled", "rejected")
_ENDED = ("completed", "failed", "busy", "no-answer", "no_answer", "canceled", "cancelled", "ended")
_LIVE = ("in_progress", "in-progress", "answered")


class AllowanceError(TryError):
    """A visitor allowance refusal; the router returns ``{code, message, resets_at}``."""

    def __init__(self, code: str, message: str, status_code: int, resets_at: str | None = None) -> None:
        super().__init__(message, status_code=status_code)
        self.code = code
        self.resets_at = resets_at

    def detail(self) -> dict[str, Any]:
        return {"code": self.code, "message": str(self), "resets_at": self.resets_at}


def _browser_used(resets_at: str | None) -> AllowanceError:
    return AllowanceError(
        "browser_tries_used",
        "You've used your free test agents for now. Sign up free to keep building, or come back after the reset.",
        429,
        resets_at,
    )


def _phone_used() -> AllowanceError:
    return AllowanceError(
        "phone_call_used",
        "You've used your free phone call. Sign up free to keep calling your phone, or test it in the browser.",
        403,
    )


def _retries_used(resets_at: str) -> AllowanceError:
    return AllowanceError(
        "phone_retries_used",
        "Too many calls didn't connect today. Try again tomorrow, or test it in the browser.",
        429,
        resets_at,
    )


def _already_calling() -> AllowanceError:
    return AllowanceError(
        "already_calling", "A call to this number is already in progress. Wait for it to end, then try again.", 409
    )


@dataclass(frozen=True)
class Visitor:
    key: str
    ip_key: str | None
    from_header: bool


def visitor_for(header: str | None, ip: str | None) -> Visitor:
    """The visitor behind a request: their browser id, else their network."""
    ip_key = _keyed("ip", ip) if ip else None
    value = (header or "").strip()
    if _UUID4.match(value):
        return Visitor(_keyed("visitor", value.lower()), ip_key, True)
    return Visitor(ip_key or _keyed("ip", "unknown"), ip_key, False)


def _now() -> datetime:
    return datetime.now(timezone.utc)


_ready: dict[str, Any] = {}


def _col(name: str):
    db = get_database()
    if _ready.get(name) is not db:
        col = db[name]
        try:
            if name == DIALS:
                col.create_index("visitor_key", name="visitor_index")
                col.create_index("number_key", name="number_index")
                col.create_index("ip_key", name="ip_index")
                col.create_index("call_id", name="call_index")
            elif name == DRAFTS:
                col.create_index([("visitor_key", 1), ("created_at", -1)], name="visitor_recent")
                col.create_index(
                    "created_at", name="created_ttl", expireAfterSeconds=max(1, settings.TRY_DRAFT_DAYS) * 86400
                )
        except Exception as exc:  # noqa: BLE001 - e.g. a TTL changed since the index was made
            logger.warning("Try allowance index on %s not created: %s", name, type(exc).__name__)
        _ready[name] = db
    return db[name]


# --- browser tries -------------------------------------------------------------------


def _browser_keys(visitor: Visitor) -> list[tuple[str, int]]:
    keys = []
    if settings.TRY_BROWSER_TRIES > 0:
        keys.append((f"v:{visitor.key}", settings.TRY_BROWSER_TRIES))
    if settings.TRY_BROWSER_TRIES_PER_IP > 0 and visitor.ip_key:
        keys.append((f"ip:{visitor.ip_key}", settings.TRY_BROWSER_TRIES_PER_IP))
    return keys


def _browser_state(doc: dict[str, Any] | None, now_iso: str) -> tuple[int, str | None]:
    """(used, locked_until) with an expired lock read as a fresh start."""
    if not doc:
        return 0, None
    lock = doc.get("locked_until")
    if lock and str(lock) <= now_iso:
        return 0, None
    return int(doc.get("used") or 0), (str(lock) if lock else None)


def browser_allowance(visitor: Visitor) -> dict[str, Any]:
    keys = _browser_keys(visitor)
    if not keys:
        return {"limit": None, "used": 0, "left": None, "resets_at": None}
    now_iso = _now().isoformat()
    col = _col(BROWSER)
    lefts, locks = [], []
    for doc_id, limit in keys:
        used, lock = _browser_state(col.find_one({"_id": doc_id}), now_iso)
        left = 0 if lock else max(0, limit - used)
        lefts.append(left)
        if lock:
            locks.append(lock)
    limit = settings.TRY_BROWSER_TRIES if settings.TRY_BROWSER_TRIES > 0 else keys[0][1]
    left = min(min(lefts), limit)
    return {
        "limit": limit,
        "used": limit - left,
        "left": left,
        "resets_at": max(locks) if left == 0 and locks else None,
    }


def _refund(doc_ids: list[str]) -> None:
    col = _col(BROWSER)
    for doc_id in doc_ids:
        # A lock can only have been set by this take (a locked key can't be taken).
        col.update_one({"_id": doc_id, "used": {"$gt": 0}}, {"$inc": {"used": -1}, "$set": {"locked_until": None}})


def take_browser_try(visitor: Visitor) -> list[str]:
    """Use one browser try for the visitor and their network, or raise
    ``browser_tries_used``. Returns what was taken (for :func:`refund_browser_try`)."""
    keys = _browser_keys(visitor)
    if not keys:
        return []
    col = _col(BROWSER)
    now = _now()
    now_iso = now.isoformat()
    lock_until = (now + timedelta(hours=max(0, settings.TRY_BROWSER_RESET_HOURS))).isoformat()
    taken: list[str] = []
    for doc_id, limit in keys:
        # A lock that has passed starts the count again.
        col.update_one(
            {"_id": doc_id, "locked_until": {"$ne": None, "$lte": now_iso}}, {"$set": {"used": 0, "locked_until": None}}
        )
        col.update_one(
            {"_id": doc_id}, {"$setOnInsert": {"used": 0, "locked_until": None, "created_at": now_iso}}, upsert=True
        )
        doc = col.find_one_and_update(
            {"_id": doc_id, "locked_until": None, "used": {"$lt": limit}},
            {"$inc": {"used": 1}, "$set": {"updated_at": now_iso}},
            return_document=ReturnDocument.AFTER,
        )
        if doc is None:
            _refund(taken)
            current = col.find_one({"_id": doc_id}) or {}
            raise _browser_used(str(current.get("locked_until") or lock_until))
        taken.append(doc_id)
        if int(doc.get("used") or 0) >= limit:
            col.update_one({"_id": doc_id, "locked_until": None}, {"$set": {"locked_until": lock_until}})
    return taken


def refund_browser_try(taken: list[str]) -> None:
    """Give back a try whose agent couldn't be made."""
    if taken:
        _refund(taken)


# --- phone calls ---------------------------------------------------------------------


def _answered(log: dict[str, Any]) -> bool:
    if log.get("try_answered_at"):
        return True  # the voice runtime started the call's pipeline: the phone was picked up
    response = str(log.get("call_response") or "").lower()
    status = str(log.get("status") or "").lower()
    if response == "answered" or status in _LIVE:
        return True
    if response in _UNANSWERED:
        return False
    # The mock provider (local demos) reports a picked-up call only as a completed one.
    duration = log.get("duration")
    return (
        str(log.get("telephony_provider") or "") == "mock"
        and status == "completed"
        and isinstance(duration, (int, float))
        and duration > 0
    )


def _ended(log: dict[str, Any]) -> bool:
    return bool(log.get("end_time_utc")) or str(log.get("status") or "").lower() in _ENDED


def settle(dial: dict[str, Any], now: datetime | None = None) -> dict[str, Any]:
    """Move a ``dialing`` record to ``used`` (answered) or ``failed`` (ended
    unanswered, or stale) from its call log."""
    if dial.get("state") != "dialing":
        return dial
    now = now or _now()
    log = get_database()["CallLogs"].find_one({"call_id": dial["call_id"]}) if dial.get("call_id") else None
    state = None
    if log and _answered(log):
        state = "used"
    elif log and _ended(log):
        state = "failed"
    elif str(dial.get("created_at") or "") < (now - STALE_DIAL).isoformat():
        state = "failed"
    if not state:
        return dial
    _col(DIALS).update_one(
        {"_id": dial["_id"], "state": "dialing"}, {"$set": {"state": state, "settled_at": now.isoformat()}}
    )
    return {**dial, "state": state}


def _settle_open(query: dict[str, Any]) -> None:
    now = _now()
    for dial in list(_col(DIALS).find({**query, "state": "dialing"})):
        settle(dial, now)


def _next_day() -> str:
    from app.services.sandbox_limits import day_start

    return (day_start() + timedelta(days=1)).isoformat()


def _visitor_or_network(visitor: Visitor) -> dict[str, Any]:
    keys: list[dict[str, Any]] = [{"visitor_key": visitor.key}]
    if visitor.ip_key:
        keys.append({"ip_key": visitor.ip_key})
    return {"$or": keys}


def _phone_counts(visitor: Visitor) -> tuple[int, int, int]:
    """(answered calls left, used, failed dials today) for the visitor and network."""
    col = _col(DIALS)
    limit = max(0, settings.TRY_FREE_PHONE_CALLS)
    left = max(0, limit - col.count_documents({"visitor_key": visitor.key, "state": "used"}))
    per_ip = settings.TRY_PHONE_CALLS_PER_IP
    if per_ip > 0 and visitor.ip_key:
        left = min(left, max(0, per_ip - col.count_documents({"ip_key": visitor.ip_key, "state": "used"})))
    from app.services.sandbox_limits import day_start

    failed = col.count_documents(
        {"visitor_key": visitor.key, "state": "failed", "created_at": {"$gte": day_start().isoformat()}}
    )
    return left, limit - left, failed


def phone_allowance(visitor: Visitor) -> dict[str, Any]:
    _settle_open(_visitor_or_network(visitor))
    left, used, failed = _phone_counts(visitor)
    cap = settings.TRY_PHONE_FAILED_PER_DAY
    return {
        "limit": max(0, settings.TRY_FREE_PHONE_CALLS),
        "used": used,
        "left": left,
        "retries_left": max(0, cap - failed) if cap > 0 else None,
    }


def allowance(visitor: Visitor) -> dict[str, Any]:
    return {"browser": browser_allowance(visitor), "phone": phone_allowance(visitor)}


def check_phone_left(visitor: Visitor) -> None:
    """Refuse ``phone_call_used`` when the visitor's free answered call is gone."""
    _settle_open(_visitor_or_network(visitor))
    if _phone_counts(visitor)[0] <= 0:
        raise _phone_used()


def begin_dial(visitor: Visitor, number_key: str, agent_id: str) -> str:
    """Check every phone rule for this visitor and number, then record the dial
    as ``dialing``. Returns the record's id."""
    col = _col(DIALS)
    mine_or_number = {"$or": [{"visitor_key": visitor.key}, {"number_key": number_key}]}
    _settle_open({"$or": [*_visitor_or_network(visitor)["$or"], {"number_key": number_key}]})
    if col.count_documents({**mine_or_number, "state": "dialing"}):
        raise _already_calling()
    left, _used, failed = _phone_counts(visitor)
    limit = max(0, settings.TRY_FREE_PHONE_CALLS)
    if left <= 0 or col.count_documents({"number_key": number_key, "state": "used"}) >= limit:
        raise _phone_used()
    cap = settings.TRY_PHONE_FAILED_PER_DAY
    if cap > 0 and failed >= cap:
        raise _retries_used(_next_day())
    dial_id = uuid.uuid4().hex
    col.insert_one(
        {
            "_id": dial_id,
            "visitor_key": visitor.key,
            "ip_key": visitor.ip_key,
            "number_key": number_key,
            "agent_id": agent_id,
            "call_id": None,
            "state": "dialing",
            "created_at": _now().isoformat(),
        }
    )
    # Two dials that raced past the check above: neither goes ahead.
    if col.count_documents({**mine_or_number, "state": "dialing", "_id": {"$ne": dial_id}}):
        col.delete_one({"_id": dial_id})
        raise _already_calling()
    return dial_id


def dial_placed(dial_id: str, call_id: str) -> None:
    _col(DIALS).update_one({"_id": dial_id}, {"$set": {"call_id": call_id or None}})


def dial_used(dial_id: str) -> None:
    _col(DIALS).update_one(
        {"_id": dial_id, "state": "dialing"}, {"$set": {"state": "used", "settled_at": _now().isoformat()}}
    )


def dial_failed(dial_id: str) -> None:
    """The provider refused the dial: nothing used, one failed dial."""
    _col(DIALS).update_one(
        {"_id": dial_id, "state": "dialing"}, {"$set": {"state": "failed", "settled_at": _now().isoformat()}}
    )


def settle_call(call_id: str) -> dict[str, Any] | None:
    """The dial record for ``call_id`` (settled), or None for calls with none
    (signed-in workspace calls)."""
    dial = _col(DIALS).find_one({"call_id": call_id})
    return settle(dial) if dial else None


# --- drafts --------------------------------------------------------------------------


def save_draft(
    visitor: Visitor, delivery: str, answers: dict[str, Any], greeting: str | None, name: str
) -> str:
    draft_id = uuid.uuid4().hex
    _col(DRAFTS).insert_one(
        {
            "_id": draft_id,
            "visitor_key": visitor.key,
            "delivery": delivery,
            "answers": answers,
            "greeting": greeting,
            "name": name,
            "created_at": _now(),
            "claimed_org_id": None,
        }
    )
    return draft_id


def update_draft(draft_id: str, visitor: Visitor, answers: dict[str, Any], greeting: str | None, name: str) -> bool:
    """Replace an unclaimed draft's content (the visitor re-prepared the same agent)."""
    result = _col(DRAFTS).update_one(
        {"_id": draft_id, "visitor_key": visitor.key, "claimed_org_id": None},
        {"$set": {"answers": answers, "greeting": greeting, "name": name, "updated_at": _now().isoformat()}},
    )
    return bool(result.matched_count)


async def claim_drafts(
    visitor: Visitor, org_id: str, create: Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]
) -> dict[str, Any]:
    """Create each unclaimed draft of this visitor in ``org_id`` (newest first,
    at most MAX_CLAIM). Each draft is claimed atomically before it is created,
    so concurrent claims never create one twice. A draft that fails is released
    for a later claim."""
    col = _col(DRAFTS)
    saved: list[dict[str, Any]] = []
    failed = 0
    drafts = list(col.find({"visitor_key": visitor.key, "claimed_org_id": None}).sort("created_at", -1).limit(MAX_CLAIM))
    for draft in drafts:
        mine = col.find_one_and_update(
            {"_id": draft["_id"], "claimed_org_id": None},
            {"$set": {"claimed_org_id": org_id, "claimed_at": _now().isoformat()}},
            return_document=ReturnDocument.AFTER,
        )
        if not mine:
            continue  # a concurrent claim took it
        try:
            agent = await create(mine)
        except Exception as exc:  # noqa: BLE001 - reported as a count; the draft stays for a retry
            logger.warning("Try draft claim failed: %s", type(exc).__name__)
            col.update_one({"_id": draft["_id"], "claimed_org_id": org_id}, {"$set": {"claimed_org_id": None}})
            failed += 1
            continue
        col.update_one({"_id": draft["_id"]}, {"$set": {"agent_id": agent.get("agent_id")}})
        saved.append({"agent_id": agent.get("agent_id"), "name": agent.get("name")})
    return {"saved": saved, "failed": failed}
