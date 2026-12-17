"""Category classification: LLM when configured, keyword rules otherwise."""
from __future__ import annotations

import logging
import re
import unicodedata
from functools import lru_cache

import httpx
import pandas as pd

from .config import Settings
from .llm import LLMClient, LLMResponseError, MessageToClassify

KEYWORDS: dict[str, tuple[str, ...]] = {
    "refund": (
        "refund", "money back", "bargasht", "pas bedid",
        "مرجوع", "بازگشت وجه", "برگشت پول", "پول برنگشته", "استرداد", "عودت",
    ),
    "payment": (
        "payment", "paid", "charged", "card", "wallet", "invoice", "factor", "pardakht",
        "پرداخت", "برداشت", "کارت", "کیف پول", "فاکتور", "تراکنش", "درگاه",
    ),
    "delivery": (
        "delivery", "deliver", "arrive", "arrived", "shipping", "courier", "tracking", "package", "parcel",
        "tahvil", "ersal", "postal", "post office",
        "ارسال", "تحویل", "مرسوله", "پیک", "بسته", "پست", "کد رهگیری",
    ),
    "product_quality": (
        "broken", "damaged", "defective", "quality", "fake", "not working", "wrong item",
        "different item", "manual", "install", "colour", "color", "kharab", "rang", "taviz",
        "خراب", "شکسته", "کیفیت", "معیوب", "تقلبی", "کار نمی", "رنگ", "لک", "راهنما",
        "نصب", "مشخصات", "تعویض", "بو ",
    ),
    "account": (
        "account", "password", "login", "log in", "sign in", "otp", "hesab", "ramz",
        "حساب", "رمز", "ورود", "پسورد", "کد تایید", "شماره موبایل",
    ),
}

CATEGORY_ORDER: tuple[str, ...] = ("refund", "payment", "account", "product_quality", "delivery")
LOGGER = logging.getLogger(__name__)
_PERSIAN_CHARACTER_TRANSLATION = str.maketrans(
    {
        "ك": "ک",
        "ي": "ی",
        "ى": "ی",
        "\u200c": " ",
    }
)


def normalize_classification_text(text: str) -> str:
    text = unicodedata.normalize("NFKC", text or "")
    text = text.translate(_PERSIAN_CHARACTER_TRANSLATION).casefold()
    return re.sub(r"\s+", " ", text).strip()


@lru_cache(maxsize=None)
def _keyword_pattern(keyword: str) -> re.Pattern[str]:
    normalized = normalize_classification_text(keyword)
    return re.compile(
        rf"(?<!\w){re.escape(normalized)}(?!\w)",
        flags=re.IGNORECASE,
    )


def classify_keywords(subject: str, body: str) -> str:
    text = normalize_classification_text(f"{subject} {body}")
    scores: dict[str, int] = {}
    for category, keywords in KEYWORDS.items():
        matched_spans: set[tuple[int, int]] = set()
        for keyword in keywords:
            matched_spans.update(
                match.span() for match in _keyword_pattern(keyword).finditer(text)
            )
        scores[category] = len(matched_spans)

    highest_score = max(scores.values(), default=0)
    if highest_score == 0:
        return "other"
    return next(
        category
        for category in CATEGORY_ORDER
        if scores[category] == highest_score
    )


def classify_messages(df: pd.DataFrame, settings: Settings) -> pd.Series:
    """Return a category per row of ``df``."""
    if not settings.llm_base_url:
        return pd.Series(
            [classify_keywords(s, b) for s, b in zip(df["subject"], df["body"])],
            index=df.index,
            dtype=object,
        )

    client = LLMClient(settings)
    batch = [
        MessageToClassify(message_id=m, subject=s, body=b)
        for m, s, b in zip(df["message_id"], df["subject"], df["body"])
    ]
    try:
        results = client.classify(batch)
    except (LLMResponseError, httpx.HTTPError) as exc:
        LOGGER.warning(
            "LLM classification failed (%s); using keyword rules for this batch",
            type(exc).__name__,
        )
        results = {}
    return pd.Series(
        [
            results[mid].category if mid in results else classify_keywords(subject, body)
            for mid, subject, body in zip(df["message_id"], df["subject"], df["body"])
        ],
        index=df.index,
        dtype=object,
    )
