"""Sandbox usage limits: what this workspace gets and how much of it is used.
See app/services/sandbox_limits.py."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Request

from app.auth import get_current_user
from app.services import sandbox_limits

router = APIRouter(prefix="/sandbox", tags=["sandbox"])


@router.get("/limits")
async def limits(request: Request, current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Every sandbox limit, with this organisation's use (and this network's organisations)."""
    from app.routers.try_agent import _client_ip

    return sandbox_limits.summary(str(current_user.get("org_id") or ""), _client_ip(request))
