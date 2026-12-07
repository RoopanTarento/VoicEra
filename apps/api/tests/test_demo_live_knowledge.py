"""Saved builder agents answer from the latest published knowledge base."""

from __future__ import annotations

from app.services.demo import calls, kb


def _card(cid: str, sector: str, answer: str) -> dict:
    return {"card_id": cid, "sector_id": sector, "title": cid, "answer": answer, "who_its_for": ""}


PINNED = {
    "kb_version": "2026-11-01.1",
    "cards": {
        "C-1": _card("C-1", "S-HEALTH", "Old amount: Rs 5 lakh"),
        "C-2": _card("C-2", "S-HEALTH", "Left out by the builder"),
        "C-3": _card("C-3", "S-HEALTH", "Withdrawn later"),
        "C-9": _card("C-9", "S-AGRI", "A flow's card from another sector"),
    },
}
LATEST = {
    "kb_version": "2026-12-01.1",
    "cards": {
        "C-1": _card("C-1", "S-HEALTH", "New amount: Rs 10 lakh"),
        "C-2": _card("C-2", "S-HEALTH", "Still left out"),
        "C-4": _card("C-4", "S-HEALTH", "Added this month"),
        "C-9": _card("C-9", "S-AGRI", "Flow card, updated"),
    },
}
DEMO = {"sector_id": "S-HEALTH", "sample_knowledge": True, "card_ids": ["C-1", "C-3", "C-9"]}


def test_latest_wording_new_cards_and_withdrawals_while_keeping_the_builders_choices(monkeypatch):
    monkeypatch.setattr(kb, "current", lambda: LATEST)
    cards = calls._agent_cards(PINNED, DEMO)
    assert cards["C-1"]["answer"] == "New amount: Rs 10 lakh"  # corrected wording
    assert "C-4" in cards  # new card of its sector
    assert "C-3" not in cards  # withdrawn
    assert "C-2" not in cards  # the builder left it out, so it stays out
    assert cards["C-9"]["answer"] == "Flow card, updated"  # carried from another sector


def test_same_version_and_own_documents_are_unchanged(monkeypatch):
    monkeypatch.setattr(kb, "current", lambda: PINNED)
    own = {"card_id": "U-1", "sector_id": "S-HEALTH", "title": "Our leaflet", "answer": "x", "who_its_for": ""}
    cards = calls._agent_cards(PINNED, {**DEMO, "session_cards": [own]})
    assert set(cards) == {"C-1", "C-3", "C-9", "U-1"}


def test_without_sample_knowledge_no_sector_cards_are_added(monkeypatch):
    monkeypatch.setattr(kb, "current", lambda: LATEST)
    cards = calls._agent_cards(PINNED, {"sector_id": "S-HEALTH", "sample_knowledge": False, "card_ids": ["C-9"]})
    assert set(cards) == {"C-9"}


def test_if_the_latest_version_cant_be_read_the_agents_own_still_works(monkeypatch):
    def broken():
        raise RuntimeError("db down")

    monkeypatch.setattr(kb, "current", broken)
    cards = calls._agent_cards(PINNED, DEMO)
    assert cards["C-1"]["answer"] == "Old amount: Rs 5 lakh" and set(cards) == {"C-1", "C-3", "C-9"}


def test_search_folds_plurals():
    cards = {
        "C-1": _card("C-1", "S-X", "Old age pension amount and how to apply"),
        "C-2": _card("C-2", "S-X", "Ration card for families"),
    }
    cards["C-1"]["title"] = "Old age pension"
    assert [c["card_id"] for c in calls._search(cards, "pensions")] == ["C-1"]
    assert [c["card_id"] for c in calls._search(cards, "family ration")] == ["C-2"]
