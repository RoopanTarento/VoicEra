"""The caller's state (build spec: "Language and state are independent").

From knowledge base v12 the agent never assumes a state: a call starts with
national rows (IN) only, and once the caller names their state (or a place in
it) that state's cards, contacts, flows and organisations come into reach. A
state with no rows gets the national answer. Older knowledge bases (no States
tab) keep their single demo state."""

from __future__ import annotations

import re
from typing import Any

from app.services.demo.kb import NATIONAL

STATE_UNKNOWN = "not known yet"
# Older knowledge bases tagged rows National, KA, State or District; their
# State and District rows are Karnataka rows.
_OLD_STATES = {"National": NATIONAL, "State": "KA", "District": "KA"}
_OLD_NAMES = {"KA": "Karnataka"}


def has_states(snap: dict[str, Any]) -> bool:
    """Whether this knowledge base finds the caller's state in the call (v12 onwards)."""
    return bool(snap.get("states"))


def row_state(row: dict[str, Any]) -> str:
    """A card's, contact's or flow's state code; IN for national rows."""
    value = str(row.get("state") or "").strip() or NATIONAL
    return _OLD_STATES.get(value, value)


def state_name(snap: dict[str, Any], code: str | None) -> str:
    if not code:
        return ""
    row = (snap.get("states") or {}).get(code)
    return row["name"] if row else _OLD_NAMES.get(code, code)


def state_codes(snap: dict[str, Any]) -> list[str]:
    """The callers' states this knowledge base has cards for (not IN)."""
    return [c for c in (snap.get("states") or {}) if c != NATIONAL]


def resolve_state(snap: dict[str, Any], text: Any) -> tuple[str | None, str | None]:
    """(state code, None) when ``text`` names one of the knowledge base's states
    (by code, name or demo city); (None, the words) for any other place;
    (None, None) for nothing or "IN"/national."""
    raw = re.sub(r"\s+", " ", str(text or "")).strip()
    if not raw or raw.upper() in (NATIONAL, "INDIA", "NATIONAL", "ALL INDIA"):
        return None, None
    low = raw.lower()
    for code, row in (snap.get("states") or {}).items():
        if code == NATIONAL:
            continue
        names = {code.lower(), str(row.get("name", "")).lower(), str(row.get("demo_city", "")).lower()}
        names.discard("")
        names.discard("—")
        if low in names or any(re.search(rf"\b{re.escape(n)}\b", low) for n in names if len(n) > 2):
            return code, None
    return None, raw[:60]


def state_display(snap: dict[str, Any], code: str | None, other: str | None = None) -> str:
    """How the prompt names the caller's state."""
    if code:
        return f"{state_name(snap, code)} ({code})"
    if other:
        return f"{other} (no cards for this state yet: give national answers)"
    return STATE_UNKNOWN


def in_reach(row: dict[str, Any], caller_state: str | None) -> bool:
    """A row the agent may use now: national, or the caller's state once known."""
    state = row_state(row)
    return state == NATIONAL or (caller_state is not None and state == caller_state)
