from __future__ import annotations

import logging

import httpx
import pandas as pd
import pytest

from app.classify import classify_keywords, classify_messages
from app.config import Settings
from app.llm import Classification, LLMClient, MessageToClassify
from app import llm


def _settings(llm_base_url: str | None = None) -> Settings:
    return Settings(
        urgent_sla_business_hours=2,
        llm_base_url=llm_base_url,
        llm_api_key=None,
        llm_model="test-model",
        llm_timeout_seconds=1,
    )


@pytest.mark.parametrize(
    ("subject", "body", "expected"),
    [
        ("Refund request", "I want my money back", "refund"),
        ("برداشت از کارت", "پرداخت دوبار انجام شده", "payment"),
        ("پیگیری بسته", "مرسوله هنوز تحویل نشده", "delivery"),
        ("Damaged item", "The screen is broken", "product_quality"),
        ("ورود به حساب", "رمز عبور کار نمی‌کند", "account"),
        ("salam, lotfan komak", "parcel nayomade", "delivery"),
        ("bargasht pool", "lotfan komak", "refund"),
        ("pardakht", "az hesab kam shode", "payment"),
        ("kharab", "product", "product_quality"),
        ("hesab", "ramz kar nemikone", "account"),
        ("Please call me", "I have a general question", "other"),
    ],
)
def test_keyword_classifier_categories(
    subject: str,
    body: str,
    expected: str,
) -> None:
    assert classify_keywords(subject, body) == expected


@pytest.mark.parametrize(
    ("subject", "expected"),
    [
        ("How do I discard this?", "other"),
        ("Can I post this review?", "other"),
    ],
)
def test_keyword_classifier_avoids_incidental_substrings(
    subject: str,
    expected: str,
) -> None:
    assert classify_keywords(subject, "") == expected


def test_keyword_classifier_normalizes_arabic_persian_forms_and_zwnj() -> None:
    assert classify_keywords("كيفيت محصول", "") == "product_quality"
    assert classify_keywords("", "این کالا کار‌نمی‌کند") == "product_quality"


def test_keyword_classifier_prefers_category_with_more_distinct_matches() -> None:
    assert classify_keywords(
        "Delivery status",
        "I paid already; where is my parcel?",
    ) == "delivery"


def test_llm_partial_results_fall_back_to_keywords_for_missing_messages(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    messages = pd.DataFrame(
        {
            "message_id": ["M1", "M2"],
            "subject": ["Password help", "Broken screen"],
            "body": ["", ""],
        }
    )
    monkeypatch.setattr(
        LLMClient,
        "classify",
        lambda _client, _batch: {"M1": Classification("account")},
    )

    categories = classify_messages(messages, _settings("https://llm.example/v1"))

    assert categories.tolist() == ["account", "product_quality"]


def test_llm_provider_failure_logs_and_falls_back_to_keywords(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    messages = pd.DataFrame(
        {
            "message_id": ["M1"],
            "subject": ["Where is my parcel?"],
            "body": ["It has not arrived."],
        }
    )

    def fail(_client: LLMClient, _batch: list[MessageToClassify]):
        raise httpx.ConnectError("provider is unavailable")

    monkeypatch.setattr(LLMClient, "classify", fail)

    with caplog.at_level(logging.WARNING):
        categories = classify_messages(messages, _settings("https://llm.example/v1"))

    assert categories.tolist() == ["delivery"]
    assert "using keyword rules for this batch" in caplog.text


def test_llm_rejects_unknown_category_and_logs_message_id(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    class FakeHttpClient:
        def __init__(self, **_kwargs: object) -> None:
            pass

        def __enter__(self) -> FakeHttpClient:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    monkeypatch.setattr(llm.httpx, "Client", FakeHttpClient)
    monkeypatch.setattr(
        LLMClient,
        "_complete",
        lambda _client, _http_client, _message: '{"category":"unrecognized"}',
    )

    with caplog.at_level(logging.WARNING):
        result = LLMClient(_settings("https://llm.example/v1")).classify(
            [MessageToClassify("M-invalid", "", "")]
        )

    assert result == {}
    assert "unknown category for message M-invalid" in caplog.text


def test_llm_invalid_json_is_logged_and_left_for_keyword_fallback(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    class FakeHttpClient:
        def __init__(self, **_kwargs: object) -> None:
            pass

        def __enter__(self) -> FakeHttpClient:
            return self

        def __exit__(self, *_args: object) -> None:
            return None

    monkeypatch.setattr(llm.httpx, "Client", FakeHttpClient)
    monkeypatch.setattr(
        LLMClient,
        "_complete",
        lambda _client, _http_client, _message: "not-json",
    )

    with caplog.at_level(logging.WARNING):
        result = LLMClient(_settings("https://llm.example/v1")).classify(
            [MessageToClassify("M-malformed", "", "")]
        )

    assert result == {}
    assert "invalid classification JSON for message M-malformed" in caplog.text
