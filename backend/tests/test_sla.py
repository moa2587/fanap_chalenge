from __future__ import annotations

from datetime import datetime, timezone

from app.sla import business_hours_between


def _utc(*args: int) -> datetime:
    return datetime(*args, tzinfo=timezone.utc)


def test_business_hours_within_one_day() -> None:
    # Monday 2026-10-26, 10:00 -> 13:30
    assert business_hours_between(_utc(2026, 10, 26, 10, 0), _utc(2026, 10, 26, 13, 30)) == 3.5


def test_business_hours_skip_weekend() -> None:
    # Wednesday 16:00 -> Saturday 10:00: one hour on each business day
    start = _utc(2026, 10, 21, 12, 30)
    end = _utc(2026, 10, 24, 6, 30)
    assert business_hours_between(start, end) == 2.0


def test_business_hours_skip_public_holidays() -> None:
    # Tuesday 2026-04-14 is 1405/01/25, a listed public holiday.
    start = _utc(2026, 4, 13, 12, 30)
    end = _utc(2026, 4, 15, 6, 30)
    assert business_hours_between(start, end) == 2.0


def test_business_hours_skip_later_public_holiday() -> None:
    # Monday 2027-01-25 is 1405/11/05, a listed public holiday.
    start = _utc(2027, 1, 24, 12, 30)
    end = _utc(2027, 1, 26, 6, 30)
    assert business_hours_between(start, end) == 2.0


def test_business_hours_empty_interval() -> None:
    t = _utc(2026, 10, 26, 10, 0)
    assert business_hours_between(t, t) == 0.0
