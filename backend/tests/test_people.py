import pytest

from conftest import ALEX, SAM, errors, sign_in

KINDS = ("organizations", "contacts", "deals")


def authors(record: dict) -> tuple[str, str]:
    return record["added_by"], record["changed_by"]


@pytest.mark.parametrize("kind", KINDS)
def test_a_record_shows_who_added_it_and_who_last_changed_it(api, client, kind):
    record = api.add(kind)
    assert authors(record) == ("Alex Rivera", "Alex Rivera")
    sign_in(client, SAM)
    assert authors(api.edit(kind, record, name="Renamed")) == ("Alex Rivera", "sam@example.com")
    assert authors(api.get(kind)[0]) == authors(api.open(kind, record)) == ("Alex Rivera", "sam@example.com")


def test_an_activity_shows_who_logged_it_and_who_last_changed_it(api, client):
    contact = api.add("contacts")
    activity = api.log(contact_id=contact["id"])
    sign_in(client, SAM)
    api.edit("activities", activity, description="Spoke again")
    [on_timeline] = api.get(f"activities?contact_id={contact['id']}")
    [on_dashboard] = api.get("dashboard")["recent_activity"]
    assert authors(on_timeline) == authors(on_dashboard) == ("Alex Rivera", "sam@example.com")


def test_saving_nothing_changes_nobody(api, client):
    record = api.add("contacts")
    sign_in(client, SAM)
    assert api.edit("contacts", record)["changed_by"] == "Alex Rivera"


def test_moving_a_deal_names_whoever_moved_it(api, client):
    contact = api.add("contacts")
    deal = api.add("deals", stage="Proposal", contact_id=contact["id"])
    sign_in(client, SAM)
    assert authors(api.move(deal, "Won")) == ("Alex Rivera", "sam@example.com")
    [entry] = api.get(f"activities?deal_id={deal['id']}")
    assert entry["type"] == "stage_change"
    assert authors(entry) == ("sam@example.com", "sam@example.com")
    assert authors(api.open("contacts", contact)) == ("Alex Rivera", "sam@example.com")


def test_winning_leaves_someone_who_is_already_a_customer_alone(api, client):
    contact = api.add("contacts", status="customer")
    deal = api.add("deals", contact_id=contact["id"])
    sign_in(client, SAM)
    api.move(deal, "Won")
    assert api.open("contacts", contact)["changed_by"] == "Alex Rivera"


def test_cards_that_only_shift_place_keep_their_last_changer(api, client):
    first, second = api.add("deals", name="First"), api.add("deals", name="Second")
    assert api.column("New") == ["Second", "First"]
    sign_in(client, SAM)
    api.move(first, "New", before=second)
    assert api.column("New") == ["First", "Second"]
    assert api.open("deals", first)["changed_by"] == "sam@example.com"
    assert api.open("deals", second)["changed_by"] == "Alex Rivera"


@pytest.mark.parametrize("field", ["added_by", "changed_by", "added_by_id", "changed_by_id"])
@pytest.mark.parametrize("kind", KINDS)
def test_nobody_can_say_a_record_is_someone_elses(api, client, kind, field):
    record = api.add(kind)
    sent = {"name": "Test", field: SAM.id}
    assert list(errors(client.post(f"/api/{kind}", json=sent))) == [field]
    assert list(errors(client.patch(f"/api/{kind}/{record['id']}", json=sent))) == [field]


def test_a_new_name_shows_everywhere_after_their_next_change(api, client):
    record = api.add("organizations")
    sign_in(client, ALEX, user_metadata={"name": "Alex Rivera-Cole"})
    api.add("contacts")
    assert authors(api.open("organizations", record)) == ("Alex Rivera-Cole", "Alex Rivera-Cole")
