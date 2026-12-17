"""Order reference extraction."""
from __future__ import annotations

import re

_PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹"
_ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"
_DIGIT_TRANSLATION = str.maketrans(
    _PERSIAN_DIGITS + _ARABIC_DIGITS,
    "0123456789" * 2,
)
ORDER_REF_PATTERN = re.compile(r"BZ-([0-9]+)", re.IGNORECASE)


def find_order_ref(text: str | None) -> str | None:
    """Return the first ``BZ-<digits>`` reference in ``text`` (upper-cased prefix)."""
    if not text:
        return None
    match = ORDER_REF_PATTERN.search(text.translate(_DIGIT_TRANSLATION))
    if match is None:
        return None
    return f"BZ-{match.group(1)}"


def extract_order_ref(order_ref: str | None, body: str | None) -> str | None:
    """Prefer the explicit ``order_ref`` field; fall back to scanning the body."""
    return find_order_ref(order_ref) or find_order_ref(body)
