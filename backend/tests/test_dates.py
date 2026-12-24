from datetime import date

import pytest

from app import clock
from app.services.dashboard import due, months_to
from app.stages import is_late
from conftest import ALEX, SAM, sign_in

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


def test_winning_just_after_local_midnight_counts_in_the_new_month(api, client, fake_clock):
    fake_clock.set(2026, 12, 31, 23, 30)
    sign_in(client, zone="Europe/Paris")
    deal = api.move(api.add("deals", value=500), "Won")
    assert deal["close_date"] == "2027-01-01"
    figures = api.get("dashboard")
    assert figures["today"] == "2027-01-01"
    assert figures["months"][-1] == {"month": "2027-01", "count": 1, "value": 500}


def test_a_deal_becomes_late_when_the_local_day_ends(api, client, fake_clock):
    fake_clock.set(2026, 12, 23, 4, 59)
    sign_in(client, zone="America/New_York")
    deal = api.add("deals", close_date="2026-12-22")
    assert deal["late"] is False
    fake_clock.set(2026, 12, 23, 5, 0)
    assert api.open("deals", deal)["late"] is True


def test_the_same_moment_is_a_different_day_for_two_people(api, client, fake_clock):
    # 11:30 on 1 January in Auckland is still 14:30 on 31 December in Los Angeles
    fake_clock.set(2026, 12, 31, 22, 30)
    closing = api.add("deals", name="Closing", close_date="2026-12-31")
    contact = api.add("contacts")
    api.log(contact_id=contact["id"], follow_up_date="2026-12-31")

    def seen_by(person, zone):
        sign_in(client, person, zone)
        figures = api.get("dashboard")
        won = api.add("deals", name=f"Won in {zone}", stage="Won")
        return {
            "today": figures["today"],
            "month": figures["months"][-1]["month"],
            "late": api.open("deals", closing)["late"],
            "follow_up": figures["follow_ups"][0]["due"],
            "won_on": won["close_date"],
        }

    assert seen_by(ALEX, "Pacific/Auckland") == {
        "today": "2027-01-01",
        "month": "2027-01",
        "late": True,
        "follow_up": "overdue",
        "won_on": "2027-01-01",
    }
    assert seen_by(SAM, "America/Los_Angeles") == {
        "today": "2026-12-31",
        "month": "2026-12",
        "late": False,
        "follow_up": "today",
        "won_on": "2026-12-31",
    }


@pytest.mark.parametrize("zone", ["", "Nowhere/Land", "../../secrets", "Europe"])
def test_an_unknown_time_zone_counts_as_utc(api, client, zone):
    sign_in(client, zone=zone)
    assert api.get("dashboard")["today"] == "2026-12-22"
