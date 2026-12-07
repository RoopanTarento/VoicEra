"""Stage directions and markdown never reach the voice."""

from __future__ import annotations

from apps.runtime.services.pipecat.speech_text import SpeechTextCleaner


def spoken(*chunks: str) -> str:
    c = SpeechTextCleaner()
    return "".join(c.feed(x) for x in chunks) + c.flush()


def test_stage_directions_are_dropped_even_split_across_chunks():
    assert spoken("Thank you for calling. ", "[call", " ends]") == "Thank you for calling. "
    assert spoken("நன்றி. [", "call ends", "]") == "நன்றி. "
    assert spoken("One moment [pause] please.") == "One moment  please."


def test_markdown_is_removed():
    assert spoken("**Six thousand** rupees, ", "# Steps\n- Visit the office\n- Bring your card") == (
        "Six thousand rupees,  Steps\n Visit the office\n Bring your card"
    )


def test_a_stray_bracket_gives_its_text_back():
    long_text = "x" * 100
    assert spoken("Note [" + long_text) == "Note " + long_text
    assert spoken("Call [104") == "Call 104"
    assert spoken("Call [104\nthen go") == "Call 104\nthen go"


def test_hyphens_inside_words_and_numbers_stay():
    assert spoken("PM-KISAN pays six thousand, 1-800-180-1551.") == "PM-KISAN pays six thousand, 1-800-180-1551."


def test_call_records_written_as_text_are_never_spoken():
    assert spoken('Thank you. \n\n{\n "topic_asked": "weather",\n "answered": "no"\n}') == "Thank you. \n\n"
    assert spoken("धन्यवाद। ", "\n\n``", "`json\n{\"ready\": \"yes\"}\n`", "``") == "धन्यवाद। \n\n"
    assert spoken("Bye. {", '"a": {"b": 1}', "} See you.") == "Bye.  See you."
    assert spoken("Bye. {\"half\": ") == "Bye. "  # an unclosed record stays dropped
