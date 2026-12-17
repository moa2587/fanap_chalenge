from __future__ import annotations

from datetime import datetime, timezone

from app.urgency import is_urgent


def _utc(*args: int) -> datetime:
    return datetime(*args, tzinfo=timezone.utc)


def test_two_business_hours_is_urgent_at_exact_threshold() -> None:
    received = _utc(2026, 10, 24, 5, 30)
    now = _utc(2026, 10, 24, 7, 30)
    assert is_urgent("high", received, None, now, 2)


def test_answered_message_is_not_urgent() -> None:
    received = _utc(2026, 10, 24, 5, 30)
    answered = _utc(2026, 10, 24, 7, 30)
    now = _utc(2026, 10, 24, 8, 0)
    assert not is_urgent("high", received, answered, now, 2)
