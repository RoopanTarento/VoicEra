"""Maximum call length for sandbox calls: end the call at the agent's
``behaviour.call_timeout_seconds``.

The API caps that value for sandbox workspaces (SANDBOX_MAX_CALL_SECONDS) in
the agent config it serves the runtime and marks it with
``behaviour.enforce_call_timeout``, so every call type (browser, phone,
inbound, campaign) ends there. Agents served without that mark (sandbox
limits off) keep their earlier behaviour: no guard. Null or 0 = no limit.
"""

from __future__ import annotations

import asyncio
from typing import Any

from loguru import logger
from pipecat.frames.frames import EndFrame

# After the graceful end, how long before the worker is cancelled outright.
FORCE_AFTER_SECONDS = 10.0


def call_time_limit(behaviour: dict[str, Any] | None) -> float | None:
    if not (behaviour or {}).get("enforce_call_timeout"):
        return None
    raw = (behaviour or {}).get("call_timeout_seconds")
    try:
        seconds = float(raw)
    except (TypeError, ValueError):
        return None
    return seconds if seconds > 0 else None


async def end_call_after(worker: Any, seconds: float, *, label: str = "session", force_after: float = FORCE_AFTER_SECONDS) -> None:
    """Sleep ``seconds``, then end the call (EndFrame); cancel the worker if it
    hasn't finished ``force_after`` seconds later. Cancel this task when the
    call ends first."""
    await asyncio.sleep(seconds)
    logger.info("Call reached its {:.0f}s limit; ending {}", seconds, label)
    await worker.queue_frame(EndFrame())
    await asyncio.sleep(force_after)
    if not getattr(worker, "has_finished", lambda: False)():
        logger.warning("Call didn't end {:.0f}s after its limit; cancelling {}", force_after, label)
        await worker.cancel()
