"""STG-1 to STG-5, through each way a stage can change."""

import pytest

from app.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY
from conftest import errors

TODAY = "2026-12-22"


def by_adding(api, deal, stage):
    fields = {key: deal[key] for key in ("name", "contact_id", "value")}
    return api.add("deals", **fields, stage=stage)


def by_editing(api, deal, stage):
    return api.edit("deals", deal, stage=stage)


def by_moving(api, deal, stage):
    return api.move(deal, stage)


CHANGES = [by_editing, by_moving]
EVERY_WAY = [by_adding, *CHANGES]


def stage_entries(api, deal):
    timeline = api.get(f"activities?deal_id={deal['id']}")
    return [entry["description"] for entry in timeline if entry["type"] == "stage_change"]


@pytest.mark.parametrize("change", EVERY_WAY)
@pytest.mark.parametrize("stage", STAGES)
def test_deal_takes_the_stages_usual_probability(api, change, stage):
    start = "New" if stage != "New" else "Qualified"
    deal = api.add("deals", stage=start, probability=33)
    assert change(api, deal, stage)["probability"] == USUAL_PROBABILITY[stage]


@pytest.mark.parametrize("change", CHANGES)
def test_probability_set_by_hand_stays_until_the_stage_changes(api, change):
    deal = api.add("deals", stage="Proposal")
    assert api.edit("deals", deal, probability=65)["probability"] == 65
    assert api.edit("deals", deal, name="Renamed")["probability"] == 65
    assert change(api, deal, "Proposal")["probability"] == 65
    assert change(api, deal, "Negotiation")["probability"] == 75


def test_probability_entered_with_the_stage_wins(api):
    assert api.add("deals", stage="Proposal", probability=0)["probability"] == 0
    deal = api.add("deals")
    assert api.edit("deals", deal, stage="Proposal", probability=65)["probability"] == 65


def test_probability_of_a_closed_deal_cannot_be_set(api, client):
    for body in (
        {"name": "Test", "stage": "Won", "probability": 90},
        {"name": "Test", "stage": "Lost", "probability": 5},
    ):
        assert list(errors(client.post("/api/deals", json=body))) == ["probability"]
    won = api.add("deals", stage="Won")
    assert list(errors(client.patch(f"/api/deals/{won['id']}", json={"probability": 50}))) == ["probability"]


def test_probability_cannot_be_cleared(api, client):
    deal = api.add("deals")
    assert list(errors(client.patch(f"/api/deals/{deal['id']}", json={"probability": None}))) == ["probability"]


@pytest.mark.parametrize("change", EVERY_WAY)
@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closing_sets_the_close_date_to_today(api, change, stage):
    deal = api.add("deals", stage="Negotiation", close_date="2027-03-01")
    assert change(api, deal, stage)["close_date"] == TODAY


@pytest.mark.parametrize("change", CHANGES)
@pytest.mark.parametrize(("first", "second"), [("Won", "Lost"), ("Lost", "Won")])
def test_changing_between_won_and_lost_sets_the_date_again(api, change, first, second):
    deal = api.add("deals", stage=first, close_date="2026-11-01")
    changed = change(api, deal, second)
    assert (changed["close_date"], changed["probability"]) == (TODAY, USUAL_PROBABILITY[second])
    assert stage_entries(api, deal) == [f"Moved from {first} to {second}"]


def test_a_date_entered_with_the_stage_wins(api):
    assert api.add("deals", stage="Won", close_date="2026-12-01")["close_date"] == "2026-12-01"
    deal = api.add("deals", stage="Negotiation", close_date="2027-03-01")
    assert api.edit("deals", deal, stage="Lost", close_date="2026-12-20")["close_date"] == "2026-12-20"


def test_closed_date_can_be_edited_but_not_blank_or_in_the_future(api, client):
    deal = api.add("deals", stage="Won")
    assert api.edit("deals", deal, close_date="2026-10-05")["close_date"] == "2026-10-05"
    assert api.edit("deals", deal, name="Renamed")["close_date"] == "2026-10-05"
    assert api.move(deal, "Won")["close_date"] == "2026-10-05"
    other = api.add("deals")
    for bad in (None, "2026-12-23"):
        for answer in (
            client.patch(f"/api/deals/{deal['id']}", json={"close_date": bad}),
            client.patch(f"/api/deals/{other['id']}", json={"stage": "Won", "close_date": bad}),
            client.post("/api/deals", json={"name": "Test", "stage": "Lost", "close_date": bad}),
        ):
            assert list(errors(answer)) == ["close_date"]
    assert api.open("deals", other)["stage"] == "New"


@pytest.mark.parametrize("change", CHANGES)
def test_moving_between_open_stages_keeps_the_date(api, change):
    deal = api.add("deals", close_date="2027-02-03")
    assert change(api, deal, "Proposal")["close_date"] == "2027-02-03"


@pytest.mark.parametrize("change", CHANGES)
@pytest.mark.parametrize("closed", ["Won", "Lost"])
@pytest.mark.parametrize("stage", OPEN_STAGES)
def test_reopening_clears_the_date(api, change, closed, stage):
    deal = api.add("deals", stage=closed)
    reopened = change(api, deal, stage)
    assert (reopened["close_date"], reopened["probability"]) == (None, USUAL_PROBABILITY[stage])


def test_reopening_with_a_new_date(api):
    deal = api.add("deals", stage="Won")
    assert api.edit("deals", deal, stage="Proposal", close_date="2027-02-01")["close_date"] == "2027-02-01"


@pytest.mark.parametrize("change", EVERY_WAY)
def test_winning_makes_the_main_contact_a_customer(api, change):
    contact = api.add("contacts")
    won = change(api, api.add("deals", contact_id=contact["id"]), "Won")
    assert api.open("contacts", contact)["status"] == "customer"
    for later in ("Negotiation", "Lost"):
        api.move(won, later)
        assert api.open("contacts", contact)["status"] == "customer"


@pytest.mark.parametrize("change", EVERY_WAY)
def test_winning_without_a_main_contact(api, change):
    bystander = api.add("contacts")
    assert change(api, api.add("deals"), "Won")["stage"] == "Won"
    assert api.open("contacts", bystander)["status"] == "lead"


@pytest.mark.parametrize("change", EVERY_WAY)
def test_losing_leaves_the_contact_alone(api, change):
    contact = api.add("contacts")
    change(api, api.add("deals", contact_id=contact["id"]), "Lost")
    assert api.open("contacts", contact)["status"] == "lead"


def test_contact_changed_in_the_same_form_is_the_one_who_becomes_a_customer(api):
    old, new = api.add("contacts"), api.add("contacts")
    deal = api.add("deals", contact_id=old["id"])
    api.edit("deals", deal, stage="Won", contact_id=new["id"])
    assert [api.open("contacts", c)["status"] for c in (old, new)] == ["lead", "customer"]


def test_contact_added_to_a_deal_already_won_keeps_their_status(api):
    contact = api.add("contacts")
    deal = api.add("deals", stage="Won")
    api.edit("deals", deal, contact_id=contact["id"])
    api.move(deal, "Won")
    assert api.open("contacts", contact)["status"] == "lead"


def test_customer_status_can_be_changed_by_hand(api):
    contact = api.add("contacts")
    deal = api.add("deals", contact_id=contact["id"], stage="Won")
    api.edit("contacts", contact, status="qualified")
    api.edit("deals", deal, name="Renamed")
    assert api.open("contacts", contact)["status"] == "qualified"


@pytest.mark.parametrize("change", CHANGES)
def test_each_change_of_stage_adds_one_entry(api, change):
    deal = api.add("deals", stage="Proposal")
    assert stage_entries(api, deal) == []
    change(api, deal, "Proposal")
    assert stage_entries(api, deal) == []
    change(api, deal, "Negotiation")
    change(api, deal, "Won")
    assert stage_entries(api, deal) == ["Moved from Negotiation to Won", "Moved from Proposal to Negotiation"]


def test_a_closed_deal_can_be_changed_after_the_computers_date_goes_back(api, client, fake_clock):
    deal = api.add("deals", stage="Won")
    fake_clock.set(2026, 12, 21, 20, 0)
    assert api.edit("deals", deal, name="Renamed")["close_date"] == TODAY
    assert api.move(deal, "Won")["close_date"] == TODAY
    assert list(errors(client.patch(f"/api/deals/{deal['id']}", json={"close_date": TODAY}))) == ["close_date"]
    assert api.edit("deals", deal, stage="Lost")["close_date"] == "2026-12-21"
