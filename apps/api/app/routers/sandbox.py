"""Sandbox usage limits (what this workspace gets and how much of it is used;
see app/services/sandbox_limits.py) and shared-number phone calls (see
app/services/shared_telephony.py)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.auth import get_current_user
from app.models.schemas import SandboxTestCallRequest, SandboxTestCallResponse
from app.services import sandbox_limits, shared_telephony
from app.services.call_log_service import CallLogNotFoundError, get_call_log
from app.services.outbound_call_service import OutboundCallError, initiate_outbound_call

router = APIRouter(prefix="/sandbox", tags=["sandbox"])


@router.get("/limits")
async def limits(request: Request, current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Every sandbox limit, with this organisation's use (and this network's organisations)."""
    from app.routers.try_agent import _client_ip

    return sandbox_limits.summary(str(current_user.get("org_id") or ""), _client_ip(request))


# --- shared-number phone calls ------------------------------------------------------------
#
# "Call me": a signed-in sandbox workspace has any of its agents call a phone
# from the shared sandbox number (see app/services/shared_telephony.py). Call
# status comes from the existing GET /calls/{call_id}; today's phone minutes
# from GET /sandbox/limits.


def _require_shared_telephony() -> None:
    if not shared_telephony.enabled():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")


def _org_id(current_user: dict[str, Any]) -> str:
    org_id = current_user.get("org_id")
    if not org_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No active organisation in token")
    return str(org_id)


@router.post("/calls/test", response_model=SandboxTestCallResponse, status_code=201)
async def sandbox_test_call(
    body: SandboxTestCallRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Have ``agent_id`` call ``to_number`` from the shared sandbox number.

    409 ``{"code", "message"}`` with code NUMBER_NOT_ALLOWED, ALREADY_CALLING,
    DAILY_LIMIT or LINES_BUSY when the call is refused.
    """
    _require_shared_telephony()
    org_id = _org_id(current_user)
    try:
        result = await initiate_outbound_call(
            org_id, body.agent_id, body.to_number, require_shared=True
        )
    except shared_telephony.SandboxCallRefused as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail()) from exc
    except OutboundCallError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    return {"call_id": str(result.get("call_id") or "")}


@router.post("/calls/{call_id}/fallback", status_code=202)
async def sandbox_call_fallback(
    call_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, bool]:
    """The voice runtime reports that the agent failed on a shared-number call:
    the carrier says a short apology and hangs up. The runtime never holds the
    shared account's credentials; the API does this for it."""
    org_id = _org_id(current_user)
    try:
        doc = get_call_log(org_id, call_id)
    except CallLogNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Call not found") from exc
    if not doc.get("platform_telephony") or doc.get("end_time_utc"):
        return {"played": False}
    played = await shared_telephony.play_fallback_and_hangup(str(doc.get("provider_call_sid") or ""))
    return {"played": played}
