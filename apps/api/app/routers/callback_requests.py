"""Callback requests for providers VoicEra doesn't provide: members ask under
Integrations; platform admins follow up. See app/services/callback_requests.py.
Access: app.rbac (members: AUTHENTICATED; platform routes: platform:manage)."""

from __future__ import annotations

from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel, Field

from app import rbac
from app.auth import get_current_user
from app.services import callback_requests
from app.services.callback_requests import CallbackRequestError

router = APIRouter(prefix="/integrations", tags=["integrations"])
platform_router = APIRouter(prefix="/platform", tags=["platform"])

Kind = Literal["asr", "tts", "llm", "telephony"]
Status = Literal["new", "contacted", "closed"]


class CallbackRequestBody(BaseModel):
    kind: Kind
    provider_id: str = Field(min_length=1, max_length=80)
    provider_name: str = Field(min_length=1, max_length=120)
    note: Optional[str] = Field(default=None, max_length=callback_requests.MAX_NOTE)
    contact_phone: Optional[str] = Field(default=None, max_length=24)


class StatusBody(BaseModel):
    status: Status


def _raise(exc: CallbackRequestError) -> None:
    raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


def _member_org(user: dict[str, Any]) -> str:
    org_id = str(user.get("org_id") or "")
    if not org_id:
        raise HTTPException(status_code=400, detail="No active organisation in token")
    if rbac.membership_role(str(user.get("email") or ""), org_id) is None:
        raise HTTPException(status_code=403, detail="You are no longer a member of this organisation")
    return org_id


@router.post("/callback-requests")
async def create_callback_request(
    body: CallbackRequestBody, response: Response, user: dict[str, Any] = Depends(get_current_user)
) -> dict[str, Any]:
    """Ask VoicEra to call back about a provider it doesn't offer. 201 for a new
    request; 200 with the open one when this organisation already asked."""
    org_id = _member_org(user)
    try:
        doc, created = callback_requests.create(
            org_id=org_id,
            email=str(user.get("email") or ""),
            kind=body.kind,
            provider_id=body.provider_id,
            provider_name=body.provider_name,
            note=body.note,
            contact_phone=body.contact_phone,
        )
    except CallbackRequestError as exc:
        _raise(exc)
        raise
    response.status_code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
    return {"id": doc["request_id"], "status": doc["status"], "created_at": doc["created_at"]}


@router.get("/callback-requests/mine")
async def my_callback_requests(user: dict[str, Any] = Depends(get_current_user)) -> list[dict[str, Any]]:
    """This organisation's callback requests, newest first."""
    return callback_requests.mine(_member_org(user))


@platform_router.get("/callback-requests")
async def list_callback_requests(
    kind: Optional[Kind] = None,
    provider: Optional[str] = Query(default=None, max_length=80),
    status_: Optional[Status] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
) -> dict[str, Any]:
    """Every callback request, newest first, filtered and paginated."""
    return callback_requests.list_requests(kind=kind, provider=provider, status=status_, page=page, page_size=page_size)


@platform_router.get("/callback-requests/summary")
async def callback_requests_summary() -> dict[str, Any]:
    """Totals by kind, provider and day (last 30 days)."""
    return callback_requests.summary()


@platform_router.get("/callback-requests/export.csv")
async def export_callback_requests(
    kind: Optional[Kind] = None,
    provider: Optional[str] = Query(default=None, max_length=80),
    status_: Optional[Status] = Query(default=None, alias="status"),
) -> Response:
    """The requests as CSV (UTF-8 with BOM, so Excel opens it correctly)."""
    data = callback_requests.export_csv(kind=kind, provider=provider, status=status_)
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="callback-requests.csv"'},
    )


@platform_router.patch("/callback-requests/{request_id}")
async def update_callback_request(
    request_id: str, body: StatusBody, user: dict[str, Any] = Depends(get_current_user)
) -> dict[str, Any]:
    try:
        return callback_requests.set_status(request_id, body.status, str(user.get("email") or ""))
    except CallbackRequestError as exc:
        _raise(exc)
        raise
