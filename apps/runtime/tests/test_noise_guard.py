"""The noise guard: a turn stuck "speaking" on background noise still ends."""

from __future__ import annotations

import numpy as np
from pipecat.audio.vad.vad_analyzer import VADParams, VADState

from apps.runtime.services.pipecat.noise_guard import (
    DEFAULT_WORDLESS_SECS,
    NoiseGuard,
    NoiseGuardedSileroVADAnalyzer,
    noise_guard_from_behaviour,
)
from apps.runtime.services.pipecat.vad import DEFAULT_VAD


class Clock:
    def __init__(self) -> None:
        self.now = 100.0

    def __call__(self) -> float:
        return self.now


def test_noise_with_no_words_ends_the_turn_and_raises_the_floor() -> None:
    clock = Clock()
    guard = NoiseGuard(wordless_secs=2.0, clock=clock)
    assert not guard.should_force_quiet(speaking=True, volume=0.62)
    clock.now += 1.9
    assert not guard.should_force_quiet(speaking=True, volume=0.62)
    clock.now += 0.2
    assert guard.should_force_quiet(speaking=True, volume=0.62)
    assert guard.floor == 0.67 and guard.trips == 1


def test_real_speech_keeps_producing_words_so_it_is_never_cut() -> None:
    clock = Clock()
    guard = NoiseGuard(wordless_secs=2.0, clock=clock)
    guard.should_force_quiet(speaking=True, volume=0.7)
    words = ["enakku", "enakku Ayushman", "enakku Ayushman card", "enakku Ayushman card venum"]
    for text in words:  # 6 s of talking, a new word every 1.5 s
        clock.now += 1.5
        guard.note_text(text)
        assert not guard.should_force_quiet(speaking=True, volume=0.7)
    assert guard.trips == 0 and guard.floor == 0.0


def test_the_same_words_again_after_a_final_count_as_new_speech() -> None:
    clock = Clock()
    guard = NoiseGuard(wordless_secs=2.0, clock=clock)
    guard.note_text("hello", final=True)
    clock.now += 5
    guard.should_force_quiet(speaking=True, volume=0.7)
    clock.now += 1.5
    guard.note_text("hello")  # said again: fresh words
    clock.now += 1.5
    assert not guard.should_force_quiet(speaking=True, volume=0.7)


def test_quiet_resets_the_timer_and_zero_turns_the_guard_off() -> None:
    clock = Clock()
    guard = NoiseGuard(wordless_secs=2.0, clock=clock)
    guard.should_force_quiet(speaking=True, volume=0.7)
    clock.now += 1.5
    guard.should_force_quiet(speaking=False, volume=0.1)
    clock.now += 1.5
    assert not guard.should_force_quiet(speaking=True, volume=0.7)
    off = NoiseGuard(wordless_secs=0, clock=clock)
    clock.now += 60
    assert not off.should_force_quiet(speaking=True, volume=0.9)


def test_the_floor_is_capped_and_never_lowers_a_stricter_setting() -> None:
    guard = NoiseGuard(wordless_secs=1.0, clock=Clock())
    guard.floor = 0.95
    guard.floor = min(guard.max_floor, guard.floor)
    assert guard.floor == 0.85
    strict = VADParams(confidence=0.7, start_secs=0.2, stop_secs=0.4, min_volume=0.9)
    assert guard.apply_floor(strict).min_volume == 0.9
    loose = VADParams(confidence=0.7, start_secs=0.2, stop_secs=0.4, min_volume=0.5)
    assert guard.apply_floor(loose).min_volume == 0.85


def test_behaviour_setting() -> None:
    assert noise_guard_from_behaviour({}).wordless_secs == DEFAULT_WORDLESS_SECS
    assert noise_guard_from_behaviour({"noise_guard_seconds": 4}).wordless_secs == 4
    assert noise_guard_from_behaviour({"noise_guard_seconds": 0}).enabled is False
    assert noise_guard_from_behaviour({"noise_guard_seconds": "x"}).wordless_secs == DEFAULT_WORDLESS_SECS


def test_defaults_are_the_sturdier_phone_line_values() -> None:
    assert DEFAULT_VAD == {"confidence": 0.7, "start_secs": 0.2, "stop_secs": 0.4, "min_volume": 0.6}


def test_silero_stuck_on_loud_noise_reports_quiet_and_keeps_the_floor_across_profiles(monkeypatch) -> None:
    """The real analyzer: constant loud 'speech' and no transcript."""
    clock = Clock()
    guard = NoiseGuard(wordless_secs=2.0, clock=clock)
    vad = NoiseGuardedSileroVADAnalyzer(
        guard=guard,
        sample_rate=16000,
        params=VADParams(confidence=0.3, start_secs=0.1, stop_secs=0.4, min_volume=0.5),
    )
    vad.set_sample_rate(16000)
    monkeypatch.setattr(vad, "voice_confidence", lambda buffer: 0.95)  # noise Silero mistakes for voice
    rng = np.random.default_rng(1)
    chunk = (rng.uniform(-1, 1, 512) * 30000).astype(np.int16).tobytes()  # 32 ms of loud noise

    states = []
    for _ in range(150):  # ~4.8 s
        clock.now += 0.032
        states.append(vad._run_analyzer(chunk))

    assert VADState.SPEAKING in states
    first_quiet = states.index(VADState.QUIET, states.index(VADState.SPEAKING))
    assert guard.trips >= 1 and guard.floor > 0.5
    assert vad.params.min_volume == guard.floor
    # Later "speech" must clear the new floor; the speaking/idle switch keeps it.
    vad.set_params(VADParams(confidence=0.3, start_secs=0.1, stop_secs=0.4, min_volume=0.5))
    assert vad.params.min_volume == guard.floor
    assert first_quiet * 0.032 >= 2.0


def test_phone_audio_8khz_noise_is_handled_too(monkeypatch) -> None:
    """Phone calls run at 8 kHz; the guard works the same there."""
    clock = Clock()
    guard = NoiseGuard(wordless_secs=2.0, clock=clock)
    vad = NoiseGuardedSileroVADAnalyzer(guard=guard, sample_rate=8000, params=VADParams(confidence=0.7, start_secs=0.2, stop_secs=0.4, min_volume=0.6))
    vad.set_sample_rate(8000)
    monkeypatch.setattr(vad, "voice_confidence", lambda buffer: 0.95)
    rng = np.random.default_rng(2)
    chunk = (rng.uniform(-1, 1, 256) * 30000).astype(np.int16).tobytes()  # 32 ms at 8 kHz
    states = []
    for _ in range(150):
        clock.now += 0.032
        states.append(vad._run_analyzer(chunk))
    assert VADState.SPEAKING in states and guard.trips >= 1
