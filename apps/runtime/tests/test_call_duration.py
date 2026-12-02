"""The maximum call length: the runtime ends a call at behaviour.call_timeout_seconds
(the API caps it for sandbox workspaces at SANDBOX_MAX_CALL_SECONDS)."""

from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock

import pytest
from pipecat.frames.frames import EndFrame

from apps.runtime.services.pipecat import duration, lifecycle


@pytest.mark.parametrize(
    "behaviour, expected",
    [
        ({"call_timeout_seconds": 180, "enforce_call_timeout": True}, 180.0),
        ({"call_timeout_seconds": 180}, None),
        ({"call_timeout_seconds": 0, "enforce_call_timeout": True}, None),
        ({"call_timeout_seconds": None, "enforce_call_timeout": True}, None),
        ({}, None),
        (None, None),
        ({"call_timeout_seconds": "x", "enforce_call_timeout": True}, None),
    ],
)
def test_call_time_limit_reads_the_behaviour(behaviour, expected) -> None:
    assert duration.call_time_limit(behaviour) == expected


class _Worker:
    def __init__(self, finishes: bool) -> None:
        self.frames: list = []
        self.finishes = finishes
        self.cancel = AsyncMock()

    async def queue_frame(self, frame) -> None:
        self.frames.append(frame)

    def has_finished(self) -> bool:
        return self.finishes


def test_the_call_ends_at_its_limit() -> None:
    worker = _Worker(finishes=True)
    asyncio.run(duration.end_call_after(worker, 0.01, force_after=0.01))
    assert len(worker.frames) == 1 and isinstance(worker.frames[0], EndFrame)
    worker.cancel.assert_not_awaited()


def test_a_call_that_doesnt_end_is_cancelled() -> None:
    worker = _Worker(finishes=False)
    asyncio.run(duration.end_call_after(worker, 0.01, force_after=0.01))
    worker.cancel.assert_awaited_once()


class _Runner:
    """Stands in for pipecat's WorkerRunner: runs until the worker gets an EndFrame."""

    def __init__(self, **_kw) -> None:
        self.worker = None

    async def add_workers(self, worker) -> None:
        self.worker = worker

    async def run(self) -> None:
        while not self.worker.frames:
            await asyncio.sleep(0.005)


def _ctx(seconds):
    return lifecycle.SessionContext(
        org_id="o", call_id=None, session_label="s", finalize_call=False, agent_id="a", sample_rate=8000, max_call_seconds=seconds
    )


def test_the_lifecycle_ends_a_call_at_max_call_seconds(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(lifecycle, "WorkerRunner", _Runner)
    worker = _Worker(finishes=True)
    asyncio.run(asyncio.wait_for(lifecycle.run_with_lifecycle(worker, _ctx(0.02)), timeout=2))
    assert isinstance(worker.frames[0], EndFrame)


def test_no_limit_means_no_guard(monkeypatch: pytest.MonkeyPatch) -> None:
    class _Quick(_Runner):
        async def run(self) -> None:
            await asyncio.sleep(0.05)

    monkeypatch.setattr(lifecycle, "WorkerRunner", _Quick)
    worker = _Worker(finishes=True)
    asyncio.run(lifecycle.run_with_lifecycle(worker, _ctx(None)))
    assert worker.frames == []


def test_a_call_that_ends_first_cancels_the_guard(monkeypatch: pytest.MonkeyPatch) -> None:
    class _Quick(_Runner):
        async def run(self) -> None:
            await asyncio.sleep(0.01)

    monkeypatch.setattr(lifecycle, "WorkerRunner", _Quick)
    worker = _Worker(finishes=True)
    asyncio.run(lifecycle.run_with_lifecycle(worker, _ctx(5)))
    assert worker.frames == []
