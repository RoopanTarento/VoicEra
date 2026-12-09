"""Environment-derived configuration for the voice runtime."""

from __future__ import annotations

import os


def voice_server_ws_base() -> str:
    base = (os.getenv("VOICE_SERVER_BASE_URL") or "").strip().rstrip("/")
    if base.startswith("https://"):
        return "wss://" + base[len("https://") :]
    if base.startswith("http://"):
        return "ws://" + base[len("http://") :]
    return base


def telephony_sample_rate() -> int:
    return int(os.getenv("SAMPLE_RATE", "8000"))


def websocket_sample_rate() -> int:
    return int(os.getenv("WEBSOCKET_SAMPLE_RATE", "16000"))


# --- Shared sandbox telephony ---------------------------------------------------
# Empty values fall back to the defaults, so .env files can list them blank.


def _env_int(name: str, default: int) -> int:
    raw = (os.getenv(name) or "").strip()
    try:
        return int(raw) if raw else default
    except ValueError:
        return default


def sandbox_closing_warning_seconds() -> int:
    """How long before a shared-number call's limit the agent says the closing line."""
    return _env_int("SANDBOX_CLOSING_WARNING_SECONDS", 30)


def sandbox_closing_message() -> str:
    return (os.getenv("SANDBOX_CLOSING_MESSAGE") or "").strip() or (
        "Just a heads-up, this test call will end in about thirty seconds."
    )
