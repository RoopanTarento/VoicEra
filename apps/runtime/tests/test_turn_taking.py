"""When the agent decides the caller has finished: by language."""

from __future__ import annotations

from pipecat.turns.user_stop import SpeechTimeoutUserTurnStopStrategy, TurnAnalyzerUserTurnStopStrategy

from apps.runtime.services.pipecat.turn_taking import (
    SMART_TURN_MAX_WAIT_SECS,
    SPEECH_TIMEOUT_SECS,
    turn_stop_strategies,
    uses_smart_turn,
)


def test_smart_turn_only_where_it_knows_every_language():
    assert uses_smart_turn(["hi"]) and uses_smart_turn(["en", "hi-IN"]) and uses_smart_turn(["mr", "bn"])
    for unknown in (["ta"], ["te"], ["kn"], ["ml"], ["gu"], ["pa"], ["od"], ["as"], ["hi", "ta"], []):
        assert not uses_smart_turn(unknown), unknown


def test_smart_turn_waits_at_most_1_2_seconds_not_3():
    [strategy] = turn_stop_strategies(["hi"], {})
    assert isinstance(strategy, TurnAnalyzerUserTurnStopStrategy)
    assert strategy._turn_analyzer._params.stop_secs == SMART_TURN_MAX_WAIT_SECS == 1.2


def test_other_languages_end_the_turn_half_a_second_after_speech():
    [strategy] = turn_stop_strategies(["ta"], {})
    assert isinstance(strategy, SpeechTimeoutUserTurnStopStrategy)
    assert strategy._user_speech_timeout == SPEECH_TIMEOUT_SECS == 0.5


def test_an_agent_can_set_its_own_wait():
    [timer] = turn_stop_strategies(["ta"], {"end_of_turn_seconds": 0.8})
    assert timer._user_speech_timeout == 0.8
    [ignored] = turn_stop_strategies(["ta"], {"end_of_turn_seconds": 99})
    assert ignored._user_speech_timeout == SPEECH_TIMEOUT_SECS
