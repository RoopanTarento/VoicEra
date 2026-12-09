"""Pipeline run lifecycle and call finalization."""

from __future__ import annotations

import asyncio
import contextlib
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from loguru import logger
from pipecat.frames.frames import TTSSpeakFrame
from pipecat.pipeline.worker import PipelineWorker
from pipecat.workers.runner import WorkerRunner

from apps.runtime.services.backend import backend_client
from apps.runtime.services.pipecat.duration import end_call_after
from apps.runtime.services.pipecat.metrics.writer import CallMetricsWriter
from apps.runtime.services.storage.transcript import TranscriptWriter


@dataclass
class SessionContext:
    org_id: str
    call_id: str | None
    session_label: str
    finalize_call: bool
    agent_id: str | None
    sample_rate: int
    transcript_writer: TranscriptWriter | None = None
    metrics_writer: CallMetricsWriter | None = None
    # End the call after this many seconds (behaviour.call_timeout_seconds); None = no limit.
    max_call_seconds: float | None = None
    # Shared-number sandbox calls: said this many seconds before the limit.
    closing_warning_seconds: float | None = None
    closing_message: str | None = None


async def finalize_call(org_id: str, call_id: str) -> None:
    try:
        await backend_client.update_call(
            call_id,
            org_id,
            {
                "end_time_utc": datetime.now(timezone.utc).isoformat(),
                "status": "completed",
                "call_response": "answered",
            },
        )
        await backend_client.notify_campaign_call_status(org_id, call_id, "answered")
    except Exception:
        logger.warning(
            "Failed to finalize call call_id={}",
            call_id,
            exc_info=True,
        )


def closing_line_at(ctx: SessionContext) -> float | None:
    """Seconds into the call at which to say the closing line, or None."""
    if not (ctx.max_call_seconds and ctx.closing_warning_seconds and ctx.closing_message):
        return None
    at = ctx.max_call_seconds - ctx.closing_warning_seconds
    return at if at > 0 else None


async def say_after(worker: Any, seconds: float, text: str) -> None:
    """Say ``text`` ``seconds`` into the call (cancel this task when the call ends first)."""
    await asyncio.sleep(seconds)
    logger.info("Call nearing its limit; saying the closing line")
    await worker.queue_frame(TTSSpeakFrame(text))


async def run_with_lifecycle(worker: PipelineWorker, ctx: SessionContext) -> None:
    runner = WorkerRunner(handle_sigint=False)
    logger.info(
        "Starting pipeline agent_id={} {} sample_rate={}",
        ctx.agent_id,
        ctx.session_label,
        ctx.sample_rate,
    )
    await runner.add_workers(worker)
    guard = (
        asyncio.create_task(end_call_after(worker, ctx.max_call_seconds, label=ctx.session_label))
        if ctx.max_call_seconds
        else None
    )
    warn_at = closing_line_at(ctx)
    closing = (
        asyncio.create_task(say_after(worker, warn_at, ctx.closing_message or ""))
        if warn_at is not None
        else None
    )
    try:
        await runner.run()
    finally:
        for task in (closing, guard):
            if task is not None:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError, Exception):
                    await task
        if ctx.transcript_writer:
            await ctx.transcript_writer.flush()
        if ctx.metrics_writer:
            await ctx.metrics_writer.flush()
        if ctx.finalize_call and ctx.call_id:
            await finalize_call(ctx.org_id, ctx.call_id)
