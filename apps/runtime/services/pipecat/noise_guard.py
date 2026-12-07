"""Keep calls moving in a noisy room.

The trap this closes: Indic Nemotron only finalizes a transcript on a VAD stop,
and the turn only ends on a VAD stop. Steady background noise (a fan, traffic,
a TV) loud enough to pass the VAD thresholds keeps it in SPEAKING, so the stop
never comes: the caller says "hello" and the agent never answers.

The guard watches two things the call already has: how long the VAD has said
"speaking", and when speech-to-text last produced a new word. Real speech keeps
producing words; noise doesn't. After ``wordless_secs`` of "speaking" with no
new words, the analyzer reports QUIET (so Nemotron finalizes what it heard and
the turn ends as usual) and raises its volume floor to just above the noise,
for the rest of the call, so the same noise stops counting as speech.
"""

from __future__ import annotations

import time
from typing import Any, Callable

from loguru import logger
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.audio.vad.vad_analyzer import VADParams, VADState
from pipecat.frames.frames import Frame, InterimTranscriptionFrame, TranscriptionFrame
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor

DEFAULT_WORDLESS_SECS = 2.5
# How far above the measured noise the new floor sits, and the highest it may
# go (a floor near 1.0 would shut out the caller too).
FLOOR_MARGIN = 0.05
MAX_FLOOR = 0.85


class NoiseGuard:
    """Decides when "speaking" is really noise. Plain state, no Pipecat types,
    so it can be tested with a fake clock."""

    def __init__(
        self,
        *,
        wordless_secs: float = DEFAULT_WORDLESS_SECS,
        margin: float = FLOOR_MARGIN,
        max_floor: float = MAX_FLOOR,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.wordless_secs = wordless_secs
        self.margin = margin
        self.max_floor = max_floor
        self.floor = 0.0
        self.trips = 0
        self._clock = clock
        self._speaking_since: float | None = None
        self._last_words_at = 0.0
        self._last_text = ""

    @property
    def enabled(self) -> bool:
        return self.wordless_secs > 0

    def note_text(self, text: str, *, final: bool = False) -> None:
        """Speech-to-text produced ``text`` (interim, or ``final`` for the utterance)."""
        text = (text or "").strip()
        if text and text != self._last_text:
            self._last_words_at = self._clock()
        # After a final, the next utterance starts afresh: the same words again
        # ("hello" … "hello") are new speech.
        self._last_text = "" if final else (text or self._last_text)

    def should_force_quiet(self, *, speaking: bool, volume: float) -> bool:
        """Called on every VAD result. True when the analyzer should report QUIET."""
        if not self.enabled or not speaking:
            self._speaking_since = None
            return False
        now = self._clock()
        if self._speaking_since is None:
            self._speaking_since = now
        since = max(self._speaking_since, self._last_words_at)
        if now - since < self.wordless_secs:
            return False
        self.floor = min(self.max_floor, max(self.floor, volume + self.margin))
        self.trips += 1
        self._speaking_since = None
        return True

    def apply_floor(self, params: VADParams) -> VADParams:
        """``params`` with min_volume no lower than the learned noise floor."""
        if self.floor <= params.min_volume:
            return params
        return VADParams(
            confidence=params.confidence,
            start_secs=params.start_secs,
            stop_secs=params.stop_secs,
            min_volume=self.floor,
        )


class NoiseGuardedSileroVADAnalyzer(SileroVADAnalyzer):
    """Silero VAD that hands a noise-stuck SPEAKING back as QUIET (see module doc)."""

    def __init__(self, *, guard: NoiseGuard, **kwargs: Any) -> None:
        self._guard = guard
        super().__init__(**kwargs)

    def set_params(self, params: VADParams) -> None:
        # The speaking/idle profile switch calls this too: keep the floor.
        super().set_params(self._guard.apply_floor(params))

    def _run_analyzer(self, buffer: bytes) -> VADState:
        state = super()._run_analyzer(buffer)
        if self._guard.should_force_quiet(speaking=state == VADState.SPEAKING, volume=self._prev_volume):
            logger.info(
                "Noise guard: {:.1f}s of 'speech' with no words; ending the turn, volume floor now {:.2f}",
                self._guard.wordless_secs,
                self._guard.floor,
            )
            # Re-applying the params resets the state machine to QUIET with the new floor.
            self.set_params(self._params)
            return VADState.QUIET
        return state


class TranscriptActivityTap(FrameProcessor):
    """Sits right after speech-to-text and tells the guard when new words arrive."""

    def __init__(self, guard: NoiseGuard) -> None:
        super().__init__()
        self._guard = guard

    async def process_frame(self, frame: Frame, direction: FrameDirection) -> None:
        await super().process_frame(frame, direction)
        if isinstance(frame, TranscriptionFrame):
            self._guard.note_text(frame.text, final=True)
        elif isinstance(frame, InterimTranscriptionFrame):
            self._guard.note_text(frame.text)
        await self.push_frame(frame, direction)


def noise_guard_from_behaviour(behaviour: dict[str, Any]) -> NoiseGuard:
    """``behaviour.noise_guard_seconds``: seconds of word-less "speech" before
    the guard steps in (default 2.5; 0 turns it off)."""
    raw = behaviour.get("noise_guard_seconds")
    try:
        secs = DEFAULT_WORDLESS_SECS if raw is None else max(0.0, float(raw))
    except (TypeError, ValueError):
        secs = DEFAULT_WORDLESS_SECS
    return NoiseGuard(wordless_secs=secs)
