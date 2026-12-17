from datetime import datetime

from backend.app.sla import business_hours_between, TEHRAN_TIMEZONE

def dt(day, hour, minute=0):
    """ساخت تاریخ و ساعت با timezone تهران"""
    return datetime(
        2026, 8, day, hour, minute,
        tzinfo=TEHRAN_TIMEZONE
    )


def test_normal_working_hours():
    # شنبه، ۱۰ تا ۱۲
    assert business_hours_between(dt(15, 10), dt(15, 12)) == 2


def test_after_working_hours():
    # شنبه، ۱۶ تا ۱۸؛ فقط یک ساعت کاری
    assert business_hours_between(dt(15, 16), dt(15, 18)) == 1


def test_outside_hours_across_days():
    # شنبه ۱۸ تا یکشنبه ۱۰؛ فقط یکشنبه ۹ تا ۱۰
    assert business_hours_between(dt(29, 18), dt(30, 10)) == 1


def test_weekend_is_excluded():
    # پنجشنبه ۱۰ تا شنبه ۱۰؛ فقط شنبه ۹ تا ۱۰
    assert business_hours_between(dt(13, 10), dt(15, 10)) == 1


def test_before_business_hours():
    # شنبه ۸ تا ۱۰؛ فقط ۹ تا ۱۰
    assert business_hours_between(dt(15, 8), dt(15, 10)) == 1


def test_official_holiday_is_excluded():
    # شنبه ۱۶ تا دوشنبه ۱۰؛ شنبه یک ساعت و دوشنبه یک ساعت
    # یکشنبه ۱۶ آگوست در فهرست تعطیلات کد قرار دارد.
    assert business_hours_between(dt(15, 16), dt(17, 10)) == 2

from backend.app.urgency import is_urgent

def test_high_message_becomes_urgent():
    # شنبه ساعت ۹ تا ۱۱؛ دو ساعت کاری
    assert is_urgent(
        "high",
        dt(15, 9),
        None,
        dt(15, 11),
        2
    ) is True


def test_high_message_not_urgent_before_sla():
    # فقط یک ساعت کاری گذشته
    assert is_urgent(
        "high",
        dt(15, 9),
        None,
        dt(15, 10),
        2
    ) is False


def test_low_message_not_urgent():
    assert is_urgent(
        "low",
        dt(15, 9),
        None,
        dt(15, 12),
        2
    ) is False


def test_answered_message_not_urgent():
    assert is_urgent(
        "high",
        dt(15, 9),
        dt(15, 12),
        dt(15, 13),
        2
    ) is False