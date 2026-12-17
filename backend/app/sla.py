"""Business-hours arithmetic for the support SLA."""
from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone

BUSINESS_START = time(9, 0)
BUSINESS_END = time(17, 0)
TEHRAN_TIMEZONE = timezone(timedelta(hours=3, minutes=30))
BUSINESS_WEEKDAYS = frozenset({0, 1, 2, 5, 6})
BUSINESS_HOLIDAYS = frozenset(
    {
        date(2026, 3, 21),
        date(2026, 3, 22),
        date(2026, 3, 23),
        date(2026, 3, 24),
        date(2026, 4, 1),
        date(2026, 4, 2),
        date(2026, 4, 14),
        date(2026, 5, 28),
        date(2026, 6, 4),
        date(2026, 6, 5),
        date(2026, 6, 26),
        date(2026, 6, 27),
        date(2026, 8, 6),
        date(2026, 8, 14),
        date(2026, 8, 16),
        date(2026, 8, 23),
        date(2026, 9, 1),
        date(2026, 11, 15),
        date(2026, 12, 24),
        date(2027, 1, 7),
        date(2027, 1, 25),
        date(2027, 2, 11),
        date(2027, 3, 1),
        date(2027, 3, 11),
        date(2027, 3, 12),
        date(2027, 3, 20),
    }
)


def is_business_day(day: date) -> bool:
    return day.weekday() in BUSINESS_WEEKDAYS


def business_hours_between(start: datetime, end: datetime) -> float:
    """Number of business hours in the half-open interval ``[start, end)``."""
    if end <= start:
        return 0.0

    start = start.astimezone(TEHRAN_TIMEZONE)
    end = end.astimezone(TEHRAN_TIMEZONE)

    total = timedelta(0)
    day = start.date()
    while day <= end.date():
        if day not in BUSINESS_HOLIDAYS and is_business_day(day):
            opens = datetime.combine(day, BUSINESS_START, tzinfo=TEHRAN_TIMEZONE)
            closes = datetime.combine(day, BUSINESS_END, tzinfo=TEHRAN_TIMEZONE)
            lo = max(opens, start)
            hi = min(closes, end)
            if hi > lo:
                total += hi - lo
        day += timedelta(days=1)

    return total.total_seconds() / 3600.0
