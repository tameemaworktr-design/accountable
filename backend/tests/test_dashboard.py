"""Every formula, against a small set worked out by hand."""

import json
from pathlib import Path

import pytest

from app.stages import expected_revenue

EXAMPLES = Path(__file__).parent / "expected_revenue_examples.json"


@pytest.mark.parametrize("example", json.loads(EXAMPLES.read_text()), ids=str)
def test_expected_revenue_examples_shared_with_the_frontend(example):
    assert expected_revenue(example["value"], example["probability"]) == example["expected"]


@pytest.fixture
def figures(api):
    # 1,005 x 10% is 100.5, which rounds up to 101 for each deal. Together that's 202, not 201.
    api.add("deals", stage="New", value=1005)
    api.add("deals", stage="New", value=1005)
    api.add("deals", stage="New", value=None)
    api.add("deals", stage="Qualified", value=2000)
    api.add("deals", stage="Negotiation", value=10000, probability=80)
    api.add("deals", stage="Won", value=3000, close_date="2026-12-01")
    api.add("deals", stage="Won", value=None, close_date="2026-12-22")
    api.add("deals", stage="Won", value=700, close_date="2026-01-01")
    api.add("deals", stage="Won", value=9999, close_date="2025-12-31")
    lost_later = api.add("deals", stage="Proposal", value=4000)
    api.move(lost_later, "Lost")
    api.add("deals", stage="Lost", value=500, close_date="2026-12-02")
    return api.get("dashboard")


def test_open_deals_and_stages(figures):
    assert figures["open_deals"] == {"count": 5, "value": 14010, "expected_revenue": 202 + 500 + 8000}
    assert [(s["stage"], s["count"], s["value"], s["expected_revenue"]) for s in figures["stages"]] == [
        ("New", 3, 2010, 202),
        ("Qualified", 1, 2000, 500),
        ("Proposal", 0, 0, 0),
        ("Negotiation", 1, 10000, 8000),
    ]


def test_months_include_empty_ones_and_leave_out_older_ones(figures):
    months = figures["months"]
    assert [m["month"] for m in months] == [f"2026-{n:02d}" for n in range(1, 13)]
    assert (months[0]["count"], months[0]["value"]) == (1, 700)
    assert (months[11]["count"], months[11]["value"]) == (2, 3000)
    assert all((m["count"], m["value"]) == (0, 0) for m in months[1:11])


def test_funnel(figures):
    won = 3000 + 700 + 9999
    assert [(step["stage"], step["value"]) for step in figures["funnel"]] == [
        ("New", won + 10000 + 4000 + 2000 + 2010 + 500),
        ("Qualified", won + 10000 + 4000 + 2000),
        ("Proposal", won + 10000 + 4000),
        ("Negotiation", won + 10000),
        ("Won", won),
    ]
    assert [step["percent"] for step in figures["funnel"]] == [100, 92, 86, 74, 43]


def test_lost_from_stage_is_remembered_and_forgotten(api):
    deal = api.add("deals", stage="Negotiation", value=100)

    def reached():
        return sum(step["value"] > 0 for step in api.get("dashboard")["funnel"])

    api.move(deal, "Lost")
    assert reached() == 4
    api.edit("deals", deal, name="Renamed")
    api.move(deal, "Lost")
    assert reached() == 4
    api.move(deal, "Won")
    assert reached() == 5
    api.move(deal, "Lost")
    assert reached() == 1
    api.move(deal, "Qualified")
    assert reached() == 2


def test_no_deals_at_all(api):
    figures = api.get("dashboard")
    assert figures["open_deals"] == {"count": 0, "value": 0, "expected_revenue": 0}
    assert {step["percent"] for step in figures["funnel"]} == {0}
    assert (len(figures["months"]), len(figures["stages"])) == (12, 4)
    assert (figures["follow_ups"], figures["recent_activity"]) == ([], [])


def test_follow_ups_are_oldest_first_and_leave_when_done(api):
    contact = api.add("contacts")
    entries = {
        day: api.log(contact_id=contact["id"], follow_up_date=day)
        for day in ("2026-12-23", "2026-12-21", "2026-12-22", "2026-10-01")
    }
    api.log(contact_id=contact["id"])

    def shown():
        return [(entry["follow_up_date"], entry["due"]) for entry in api.get("dashboard")["follow_ups"]]

    assert shown() == [
        ("2026-10-01", "overdue"),
        ("2026-12-21", "overdue"),
        ("2026-12-22", "today"),
        ("2026-12-23", "upcoming"),
    ]
    api.edit("activities", entries["2026-12-21"], done=True)
    assert len(shown()) == 3
    api.edit("activities", entries["2026-12-21"], done=False)
    assert len(shown()) == 4


def test_recent_activity_is_the_latest_ten_with_stage_changes(api):
    deal = api.add("deals")
    for day in range(1, 13):
        api.log(deal_id=deal["id"], description=str(day), happened_at=f"2026-12-{day:02d}T09:00:00Z")
    api.move(deal, "Qualified")
    recent = [entry["description"] for entry in api.get("dashboard")["recent_activity"]]
    assert recent == ["Moved from New to Qualified", *(str(day) for day in range(12, 3, -1))]
