"""Runtime side of sandbox calls on the shared number.

- any agent is answered on a shared-number call; recording is skipped and
  the answer time is stamped (phone minutes are billed from it);
- a carrier concurrency refusal (hangup cause 5030) is recorded as LINES_BUSY;
- the agent says a closing line shortly before the call limit;
- if the agent pipeline fails, the API is asked to apologise and hang up.
"""

from __future__ import annotations

import asyncio
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from pipecat.frames.frames import EndFrame, TTSSpeakFrame

from apps.runtime.services.pipecat import lifecycle as lifecycle_module
from apps.runtime.services.pipecat.lifecycle import SessionContext, closing_line_at, run_with_lifecycle


def _shared_log(**overrides: Any) -> dict[str, Any]:
    log = {
        "call_id": "call-s1",
        "agent_id": "agent-2",
        "call_type": "outbound",
        "platform_telephony": True,
        "telephony_provider": "plivo",
        "end_time_utc": None,
    }
    log.update(overrides)
    return log


def _websocket_agent() -> dict[str, Any]:
    return {"agent_id": "agent-2", "org_id": "org-1", "name": "WS", "agent_category": "websocket", "telephony": None}


def _telephony_agent() -> dict[str, Any]:
    return {"agent_id": "agent-1", "org_id": "org-1", "name": "Tel", "agent_category": "telephony",
            "telephony": {"provider": "plivo"}}


# --- answer webhook ---------------------------------------------------------------------------


@patch("apps.runtime.routes.telephony._start_provider_recording")
@patch("apps.runtime.routes.telephony.backend_client.update_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.get_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.get_agent", new_callable=AsyncMock)
def test_a_browser_agent_is_answered_on_a_shared_call_without_recording(
    get_agent: AsyncMock, get_call: AsyncMock, update_call: AsyncMock, start_recording: Any, client: TestClient
) -> None:
    get_agent.return_value = _websocket_agent()
    get_call.return_value = _shared_log()
    r = client.post("/answer", params={"agent_id": "agent-2", "org_id": "org-1", "call_id": "call-s1"},
                    data={"event": "answer", "CallUUID": "sid-1"})
    assert r.status_code == 200 and "<Stream" in r.text
    start_recording.assert_not_called()
    call_id, org_id, body = update_call.await_args.args
    assert (call_id, org_id) == ("call-s1", "org-1") and set(body) == {"answered_at_utc"}


@patch("apps.runtime.routes.telephony.backend_client.get_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.get_agent", new_callable=AsyncMock)
def test_a_browser_agent_is_refused_off_the_shared_number(
    get_agent: AsyncMock, get_call: AsyncMock, client: TestClient
) -> None:
    get_agent.return_value = _websocket_agent()
    get_call.return_value = _shared_log(platform_telephony=False)
    r = client.post("/answer", params={"agent_id": "agent-2", "org_id": "org-1", "call_id": "call-s1"},
                    data={"event": "answer"})
    assert r.status_code == 400


@patch("apps.runtime.routes.telephony.asyncio.create_task")
@patch("apps.runtime.routes.telephony._start_provider_recording")
@patch("apps.runtime.routes.telephony.backend_client.update_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.get_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.get_agent", new_callable=AsyncMock)
def test_an_own_number_call_still_records_and_isnt_stamped(
    get_agent: AsyncMock, get_call: AsyncMock, update_call: AsyncMock, start_recording: Any, create_task: Any,
    client: TestClient,
) -> None:
    get_agent.return_value = _telephony_agent()
    get_call.return_value = _shared_log(agent_id="agent-1", platform_telephony=False)
    r = client.post("/answer", params={"agent_id": "agent-1", "org_id": "org-1", "call_id": "call-s1"},
                    data={"event": "answer", "CallUUID": "sid-1"})
    assert r.status_code == 200
    start_recording.assert_called_once()
    update_call.assert_not_awaited()


@patch("apps.runtime.routes.telephony.backend_client.update_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.get_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.get_agent", new_callable=AsyncMock)
def test_the_answer_still_streams_when_the_stamp_fails(
    get_agent: AsyncMock, get_call: AsyncMock, update_call: AsyncMock, client: TestClient
) -> None:
    get_agent.return_value = _websocket_agent()
    get_call.return_value = _shared_log()
    update_call.side_effect = RuntimeError("backend down")
    r = client.post("/answer", params={"agent_id": "agent-2", "org_id": "org-1", "call_id": "call-s1"},
                    data={"event": "answer"})
    assert r.status_code == 200 and "<Stream" in r.text


@patch("apps.runtime.routes.telephony.backend_client.notify_campaign_call_status", new_callable=AsyncMock)
@patch("apps.runtime.routes.telephony.backend_client.update_call", new_callable=AsyncMock)
def test_a_carrier_concurrency_refusal_is_recorded_as_lines_busy(
    update_call: AsyncMock, _notify: AsyncMock, client: TestClient
) -> None:
    r = client.post("/answer", params={"agent_id": "agent-2", "org_id": "org-1", "call_id": "call-s1"},
                    data={"Event": "Hangup", "CallUUID": "sid-1", "CallStatus": "failed", "HangupCauseCode": "5030"})
    assert r.status_code == 200
    body = update_call.await_args.args[2]
    assert body["end_reason"] == "LINES_BUSY" and body["call_response"] == "failed"


# --- media stream -------------------------------------------------------------------------------

_START = {"event": "start", "start": {"callSid": "sid-1", "streamSid": "st-1"}}


@patch("apps.runtime.routes.agent.run_websocket_bot", new_callable=AsyncMock)
@patch("apps.runtime.routes.agent.run_telephony_bot", new_callable=AsyncMock)
@patch("apps.runtime.routes.agent.backend_client.get_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.agent.backend_client.get_agent", new_callable=AsyncMock)
def test_a_browser_agent_runs_as_a_phone_call_on_the_shared_number(
    get_agent: AsyncMock, get_call: AsyncMock, run_telephony: AsyncMock, run_websocket: AsyncMock, client: TestClient
) -> None:
    get_agent.return_value = _websocket_agent()
    get_call.return_value = _shared_log()
    with client.websocket_connect("/agent/org-1/agent-2?call_id=call-s1") as ws:
        ws.send_json(_START)
        ws.close()
    run_websocket.assert_not_awaited()
    kwargs = run_telephony.await_args.kwargs
    assert kwargs["provider"] == "plivo" and kwargs["platform_call"] is True
    get_call.assert_awaited_once_with("call-s1", "org-1")


@pytest.mark.parametrize("shared", [True, False])
@patch("apps.runtime.routes.agent.backend_client.platform_call_fallback", new_callable=AsyncMock)
@patch("apps.runtime.routes.agent.run_telephony_bot", new_callable=AsyncMock)
@patch("apps.runtime.routes.agent.backend_client.get_call", new_callable=AsyncMock)
@patch("apps.runtime.routes.agent.backend_client.get_agent", new_callable=AsyncMock)
def test_a_failed_agent_gets_the_fallback_on_shared_calls_only(
    get_agent: AsyncMock, get_call: AsyncMock, run_telephony: AsyncMock, fallback: AsyncMock, shared: bool,
    client: TestClient,
) -> None:
    get_agent.return_value = _telephony_agent()
    get_call.return_value = _shared_log(agent_id="agent-1", platform_telephony=shared)
    run_telephony.side_effect = RuntimeError("TTS key invalid")
    with client.websocket_connect("/agent/org-1/agent-1?call_id=call-s1") as ws:
        ws.send_json(_START)
        try:
            ws.receive_text()
        except Exception:
            pass
    assert run_telephony.await_args.kwargs["platform_call"] is shared
    if shared:
        fallback.assert_awaited_once_with("call-s1", "org-1")
    else:
        fallback.assert_not_awaited()


# --- closing line before the limit ------------------------------------------------------------------


class _Runner:
    latest: "_Runner | None" = None

    def __init__(self, handle_sigint: bool = False) -> None:
        self._done = asyncio.Event()
        _Runner.latest = self

    async def add_workers(self, *workers: Any) -> None:
        pass

    async def run(self) -> None:
        await self._done.wait()


class _Worker:
    def __init__(self) -> None:
        self.frames: list[Any] = []

    async def queue_frame(self, frame: Any) -> None:
        self.frames.append(frame)
        if isinstance(frame, EndFrame) and _Runner.latest:
            _Runner.latest._done.set()

    def has_finished(self) -> bool:
        return True


@pytest.fixture
def _lifecycle(monkeypatch):
    monkeypatch.setattr(lifecycle_module, "WorkerRunner", _Runner)
    monkeypatch.setattr(lifecycle_module.backend_client, "update_call", AsyncMock())
    monkeypatch.setattr(lifecycle_module.backend_client, "notify_campaign_call_status", AsyncMock())


def _ctx(**overrides: Any) -> SessionContext:
    values: dict[str, Any] = dict(
        org_id="org-1", call_id="call-1", session_label="test", finalize_call=True, agent_id="agent-1",
        sample_rate=8000, max_call_seconds=0.15, closing_warning_seconds=0.1, closing_message="Wrapping up soon.",
    )
    values.update(overrides)
    return SessionContext(**values)


@pytest.mark.asyncio
async def test_the_closing_line_comes_before_the_limit(_lifecycle):
    worker = _Worker()
    await run_with_lifecycle(worker, _ctx())
    kinds = [type(f) for f in worker.frames]
    assert kinds[:2] == [TTSSpeakFrame, EndFrame]
    assert worker.frames[0].text == "Wrapping up soon."


@pytest.mark.asyncio
async def test_no_closing_line_off_the_shared_number(_lifecycle):
    worker = _Worker()
    await run_with_lifecycle(worker, _ctx(closing_warning_seconds=None, closing_message=None))
    assert [type(f) for f in worker.frames] == [EndFrame]


def test_no_closing_line_when_the_call_is_shorter_than_the_warning():
    assert closing_line_at(_ctx(max_call_seconds=20, closing_warning_seconds=30)) is None
    assert closing_line_at(_ctx(max_call_seconds=None)) is None
    assert closing_line_at(_ctx(max_call_seconds=180, closing_warning_seconds=30)) == 150
