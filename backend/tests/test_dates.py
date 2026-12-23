from datetime import date

import pytest

from app import clock
from app.services.dashboard import due, months_to
from app.stages import is_late

TODAY = date(2026, 12, 22)
YESTERDAY, TOMORROW = date(2026, 12, 21), date(2026, 12, 23)


@pytest.mark.parametrize(("day", "late"), [(YESTERDAY, True), (TODAY, False), (TOMORROW, False), (None, False)])
def test_late(day, late):
    assert is_late("Proposal", day, TODAY) is late
    assert is_late("Won", day, TODAY) is False
    assert is_late("Lost", day, TODAY) is False


def test_late_deals_are_marked_in_lists(api):
    api.add("deals", close_date="2026-12-21")
    assert api.get("deals")[0]["late"] is True


@pytest.mark.parametrize(("day", "state"), [(YESTERDAY, "overdue"), (TODAY, "today"), (TOMORROW, "upcoming")])
def test_due(day, state):
    assert due(day, TODAY) == state


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        (date(2026, 12, 31), "2026-01", "2026-12"),
        (date(2027, 1, 1), "2026-02", "2027-01"),
        (date(2028, 2, 29), "2027-03", "2028-02"),
    ],
)
def test_twelve_months_across_year_ends(today, first, last):
    months = months_to(today)
    assert (len(months), months[0], months[-1]) == (12, first, last)


@pytest.mark.parametrize(
    ("utc", "offset", "local"),
    [
        ((2026, 12, 31, 23, 30), 0, date(2026, 12, 31)),
        ((2026, 12, 31, 23, 30), 1, date(2027, 1, 1)),
        ((2027, 1, 1, 4, 59), -5, date(2026, 12, 31)),
        ((2027, 1, 1, 5, 0), -5, date(2027, 1, 1)),
    ],
)
def test_today_is_the_local_date(fake_clock, utc, offset, local):
    fake_clock.set(*utc, utc_offset=offset)
    assert clock.today() == local


def test_winning_just_after_local_midnight_counts_in_the_new_month(api, fake_clock):
    fake_clock.set(2026, 12, 31, 23, 30, utc_offset=1)
    deal = api.move(api.add("deals", value=500), "Won")
    assert deal["close_date"] == "2027-01-01"
    figures = api.get("dashboard")
    assert figures["today"] == "2027-01-01"
    assert figures["months"][-1] == {"month": "2027-01", "count": 1, "value": 500}


def test_a_deal_becomes_late_when_the_local_day_ends(api, fake_clock):
    fake_clock.set(2026, 12, 23, 4, 59, utc_offset=-5)
    deal = api.add("deals", close_date="2026-12-22")
    assert deal["late"] is False
    fake_clock.set(2026, 12, 23, 5, 0, utc_offset=-5)
    assert api.open("deals", deal)["late"] is True
