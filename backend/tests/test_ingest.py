from __future__ import annotations

from pathlib import Path

import pandas as pd

from app.ingest import load_messages, parse_timestamps


def test_loads_all_clean_rows(sample_csv: Path) -> None:
    df = load_messages(sample_csv)
    assert list(df["message_id"]) == ["M001", "M002", "M003", "M004"]
    assert "does not work" in df.loc[3, "body"]


def test_iso_timestamps_are_utc(sample_csv: Path) -> None:
    df = load_messages(sample_csv)
    assert df.loc[0, "received_at"] == pd.Timestamp("2026-10-26T08:00:00Z")
    assert str(df["received_at"].dt.tz) == "UTC"
    assert pd.isna(df.loc[1, "answered_at"])


def test_jalali_timestamps_parse_as_tehran_local_time() -> None:
    timestamps = parse_timestamps(pd.Series(["۱۴۰۵/۰۱/۲۵ ۱۴:۳۲"]))
    assert timestamps.iloc[0] == pd.Timestamp("2026-04-14T11:02:00Z")


def test_loads_jalali_timestamp_rows(sample_csv: Path, tmp_path: Path) -> None:
    csv_text = sample_csv.read_text(encoding="utf-8")
    csv_text += (
        "M005,C400,email,۱۴۰۵/۰۱/۲۵ ۱۴:۳۲,,Order status,Where is my order?,,high\n"
    )
    path = tmp_path / "jalali-export.csv"
    path.write_text(csv_text, encoding="utf-8")

    df = load_messages(path)
    assert len(df) == 5
    assert df.loc[4, "received_at"] == pd.Timestamp("2026-04-14T11:02:00Z")
