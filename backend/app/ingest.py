"""Loading the support-system CSV export into a DataFrame."""
from __future__ import annotations

import re
from datetime import date, datetime, time
from pathlib import Path
from typing import IO

import pandas as pd

from .sla import TEHRAN_TIMEZONE

COLUMNS: list[str] = [
    "message_id",
    "customer_id",
    "channel",
    "received_at",
    "answered_at",
    "subject",
    "body",
    "order_ref",
    "severity_hint",
]

_PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹"
_ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"
_DIGIT_TRANSLATION = str.maketrans(
    _PERSIAN_DIGITS + _ARABIC_DIGITS,
    "0123456789" * 2,
)
_JALALI_TIMESTAMP = re.compile(
    r"(\d{4})/(\d{1,2})/(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?"
)


def _jalali_to_gregorian(year: int, month: int, day: int) -> date:
    if not 1 <= month <= 12 or day < 1:
        raise ValueError("invalid Jalali date")

    jalali_year = year + 1595
    days = (
        -355668
        + 365 * jalali_year
        + (jalali_year // 33) * 8
        + ((jalali_year % 33 + 3) // 4)
        + day
    )
    days += (month - 1) * 31 if month < 7 else (month - 7) * 30 + 186

    gregorian_year = 400 * (days // 146097)
    days %= 146097
    if days > 36524:
        gregorian_year += 100 * ((days - 1) // 36524)
        days = (days - 1) % 36524
        if days >= 365:
            days += 1
    gregorian_year += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        gregorian_year += (days - 1) // 365
        days = (days - 1) % 365

    gregorian_day = days + 1
    leap_year = gregorian_year % 4 == 0 and (
        gregorian_year % 100 != 0 or gregorian_year % 400 == 0
    )
    month_days = (31, 29 if leap_year else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
    gregorian_month = 1
    for month_length in month_days:
        if gregorian_day <= month_length:
            break
        gregorian_day -= month_length
        gregorian_month += 1
    return date(gregorian_year, gregorian_month, gregorian_day)


def _parse_jalali_timestamp(value: str) -> pd.Timestamp | None:
    match = _JALALI_TIMESTAMP.fullmatch(value.translate(_DIGIT_TRANSLATION).strip())
    if match is None:
        return None

    year, month, day, hour, minute, second = (
        int(part) if part is not None else 0 for part in match.groups()
    )
    if not 1 <= month <= 12:
        return None
    max_day = 31 if month <= 6 else 30
    if month == 12:
        year_length = (
            _jalali_to_gregorian(year + 1, 1, 1) - _jalali_to_gregorian(year, 1, 1)
        ).days
        max_day = 30 if year_length == 366 else 29
    if day > max_day:
        return None

    try:
        local_time = datetime.combine(
            _jalali_to_gregorian(year, month, day),
            time(hour, minute, second),
            tzinfo=TEHRAN_TIMEZONE,
        )
    except ValueError:
        return None
    return pd.Timestamp(local_time).tz_convert("UTC")


def parse_timestamps(values: pd.Series) -> pd.Series:
    """Parse ISO-8601 UTC and local Jalali timestamps into UTC values."""
    parsed = pd.to_datetime(values, errors="coerce", utc=True, format="ISO8601")
    for index, value in values.items():
        if pd.isna(parsed.at[index]) and value:
            jalali_value = _parse_jalali_timestamp(value)
            if jalali_value is not None:
                parsed.at[index] = jalali_value
    return parsed


def load_messages(source: str | Path | IO[bytes] | IO[str]) -> pd.DataFrame:
    """Read a support export and return one row per message, in file order."""
    df = pd.read_csv(source, dtype=str, keep_default_na=False)

    missing = [c for c in COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"export is missing columns: {', '.join(missing)}")

    df = df[COLUMNS].fillna("")
    for col in ("message_id", "customer_id", "channel", "order_ref", "severity_hint"):
        df[col] = df[col].str.strip()
    df["severity_hint"] = df["severity_hint"].str.lower()

    df = df[df["message_id"] != ""]

    df["received_at"] = parse_timestamps(df["received_at"])
    df["answered_at"] = parse_timestamps(df["answered_at"])

    # discard malformed rows
    df = df.dropna(subset=["received_at"])

    return df.reset_index(drop=True)
