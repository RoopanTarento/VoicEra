"""Sandbox campaign lifecycle rules shared by the API and the orchestrator.

- The sandbox's running-campaign limit (``sandbox_limits.check_campaign_start``)
  is checked under a short per-organisation Redis lock, so two starts or
  resumes at the same moment cannot both pass it.
- Campaigns the sandbox paused for today's minutes (``LIMIT_PAUSE_REASON``)
  resume on their own once the sandbox day resets (``resume_after``).
- Shared-number campaigns join the campaign lines' fair share when they start
  and leave it when they stop.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, AsyncIterator, Awaitable, Callable

from app.services import sandbox_limits, shared_telephony
from app.services.campaign import campaign_repository as repo
from app.services.campaign.runner import campaign_runner_service

logger = logging.getLogger(__name__)

_LOCK_SECONDS = 15
_LOCK_KEY = "sandbox:campaign:startlock:{org_id}"
_RELEASE = """
if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end
return 0
"""


class CampaignStartRefused(Exception):
    """Another campaign holds the organisation's slot, or one is starting now."""

    def __init__(self, message: str, status_code: int = 409, code: str = "active_campaigns") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code


@asynccontextmanager
async def org_start_lock(org_id: str) -> AsyncIterator[None]:
    """Serialise campaign starts and resumes within one organisation."""
    key = _LOCK_KEY.format(org_id=org_id)
    token = uuid.uuid4().hex
    try:
        client = await shared_telephony._redis()
        acquired = await client.set(key, token, nx=True, ex=_LOCK_SECONDS)
    except Exception as exc:
        logger.error("sandbox_campaign.lock_failed org_id=%s error=%s", org_id, exc)
        raise CampaignStartRefused(
            "Campaigns can't start right now. Try again shortly.", status_code=503, code="unavailable"
        ) from exc
    if not acquired:
        raise CampaignStartRefused("Another campaign is starting in this workspace. Try again in a moment.")
    try:
        yield
    finally:
        try:
            await client.eval(_RELEASE, 1, key, token)
        except Exception as exc:
            logger.warning("sandbox_campaign.unlock_failed org_id=%s error=%s", org_id, exc)


async def guarded_start(
    org_id: str, campaign: dict[str, Any], start: Callable[[], Awaitable[None]]
) -> None:
    """Run ``start`` (which moves the campaign to running/syncing) only while
    the organisation has a free campaign slot, atomically per organisation.
    Outside the sandbox (limits off) it just runs ``start``."""
    campaign_id = str(campaign["campaign_id"])
    if not sandbox_limits.enabled():
        await start()
        return
    async with org_start_lock(org_id):
        try:
            await asyncio.to_thread(sandbox_limits.check_campaign_start, org_id, campaign_id)
        except sandbox_limits.SandboxLimitError as exc:
            raise CampaignStartRefused(str(exc), exc.status_code, exc.code) from exc
        await start()
    if campaign.get("platform_telephony"):
        await shared_telephony.campaign_started(campaign_id)


async def stopped(campaign: dict[str, Any] | None) -> None:
    """A shared-number campaign paused, finished or was deleted."""
    if campaign and campaign.get("platform_telephony"):
        await shared_telephony.campaign_stopped(str(campaign["campaign_id"]))


def _due(campaign: dict[str, Any], now: datetime) -> bool:
    raw = campaign.get("resume_after")
    if not raw:
        return False
    try:
        at = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    except ValueError:
        return False
    if at.tzinfo is None:
        at = at.replace(tzinfo=timezone.utc)
    return at <= now


async def resume_due_campaigns(now: datetime | None = None) -> list[str]:
    """Resume campaigns the sandbox paused for today's minutes once the day
    has reset. One whose organisation already runs another campaign stays
    paused and is retried on the next check. Returns the ids resumed."""
    if not sandbox_limits.enabled():
        return []
    now = now or datetime.now(timezone.utc)
    paused = await asyncio.to_thread(repo.get_campaigns_by_status, ["paused"])
    resumed: list[str] = []
    for campaign in paused:
        if campaign.get("paused_reason") != sandbox_limits.LIMIT_PAUSE_REASON or not _due(campaign, now):
            continue
        campaign_id = str(campaign["campaign_id"])
        org_id = str(campaign.get("org_id") or "")

        async def _resume(cid: str = campaign_id) -> None:
            await campaign_runner_service.resume_campaign(cid)
            await asyncio.to_thread(repo.update_campaign, cid, resume_after=None)

        try:
            await guarded_start(org_id, campaign, _resume)
        except CampaignStartRefused:
            continue
        except Exception as exc:
            logger.error("sandbox_campaign.auto_resume_failed campaign=%s error=%s", campaign_id, exc)
            continue
        logger.info("Campaign %s resumed after the sandbox day reset", campaign_id)
        resumed.append(campaign_id)
    return resumed
