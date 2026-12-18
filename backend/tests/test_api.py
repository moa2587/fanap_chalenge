from __future__ import annotations

from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api import app
from app.llm import LLMClient

client = TestClient(app)


def test_health() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_analyze_upload(sample_csv: Path) -> None:
    with sample_csv.open("rb") as fh:
        response = client.post(
            "/api/analyze",
            params={"now": "2026-10-26T12:00:00Z"},
            files={"file": ("export.csv", fh, "text/csv")},
        )
    assert response.status_code == 200
    body = response.json()
    assert body["total_unique_messages"] == 3
    assert body["messages"][0]["received_at"] == "2026-10-26T08:00:00Z"
    calendar = body["business_calendar"]
    assert calendar["sla_business_minutes"] == 120
    assert calendar["utc_offset_minutes"] == 210
    assert calendar["business_start_minute"] == 540
    assert calendar["business_end_minute"] == 1020
    assert calendar["business_weekdays"] == [0, 1, 2, 5, 6]
    assert len(calendar["holidays"]) == 26


def test_analyze_upload_does_not_call_llm_when_configured(
    sample_csv: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LLM_BASE_URL", "https://llm.example/v1")

    def unexpected_classification(*_args, **_kwargs):
        raise AssertionError("dashboard analysis must not call the LLM")

    monkeypatch.setattr(LLMClient, "classify", unexpected_classification)

    with sample_csv.open("rb") as fh:
        response = client.post(
            "/api/analyze",
            params={"now": "2026-10-26T12:00:00Z"},
            files={"file": ("export.csv", fh, "text/csv")},
        )

    assert response.status_code == 200
    assert response.json()["total_unique_messages"] == 3


def test_draft_endpoint_returns_blocked_contract_when_llm_is_unconfigured() -> None:
    response = client.post(
        "/api/draft",
        json={
            "message_id": "M-draft",
            "customer_id": "C-draft",
            "subject": "پیگیری سفارش",
            "body": "سفارشم نرسیده است",
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "message_id": "M-draft",
        "draft": "",
        "language": "fa",
        "blocked": True,
        "warnings": ["تهیهٔ پیش‌نویس هوشمند در دسترس نیست؛ پاسخی تولید نشد."],
    }


def test_draft_endpoint_returns_http_200_when_llm_times_out(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LLM_BASE_URL", "https://llm.example/v1")

    def timeout(*_args, **_kwargs):
        raise httpx.ReadTimeout("provider timed out")

    monkeypatch.setattr(LLMClient, "complete_text", timeout)
    response = client.post(
        "/api/draft",
        json={
            "message_id": "M-timeout",
            "customer_id": "C-timeout",
            "subject": "Parcel status",
            "body": "My parcel has not arrived.",
        },
    )

    assert response.status_code == 200
    assert response.json()["message_id"] == "M-timeout"
    assert response.json()["draft"] == ""
    assert response.json()["language"] == "en"
    assert response.json()["blocked"] is True
    assert response.json()["warnings"]
