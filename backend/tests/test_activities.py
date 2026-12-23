import pytest

from conftest import errors


@pytest.fixture
def contact(api):
    return api.add("contacts", name="Priya")


@pytest.fixture
def deal(api, contact):
    return api.add("deals", name="Rollout", contact_id=contact["id"])


def descriptions(api, field, record):
    return [entry["description"] for entry in api.get(f"activities?{field}={record['id']}")]


def test_log_open_edit_and_delete(api, contact):
    entry = api.log(contact_id=contact["id"], type="call", description=" Called ", happened_at="2026-12-21T09:00:00Z")
    assert (entry["type"], entry["description"], entry["happened_at"]) == ("call", "Called", "2026-12-21T09:00:00Z")
    assert (entry["contact_name"], entry["deal_name"], entry["done"]) == ("Priya", None, False)
    edited = api.edit("activities", entry, type="email", description="Wrote", happened_at="2026-12-20T09:00:00+02:00")
    assert (edited["type"], edited["description"], edited["happened_at"]) == ("email", "Wrote", "2026-12-20T07:00:00Z")
    api.delete("activities", entry)
    assert descriptions(api, "contact_id", contact) == []


def test_happens_now_unless_told_otherwise(api, contact):
    assert api.log(contact_id=contact["id"])["happened_at"] == "2026-12-22T12:00:00Z"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("description", " "),
        ("description", None),
        ("type", "meeting"),
        ("type", "stage_change"),
        ("happened_at", "2026-12-22T12:00:01Z"),
        ("happened_at", "2026-12-22T10:00:00"),
        ("follow_up_date", "soon"),
        ("deleted_deal_name", "Something"),
    ],
)
def test_bad_input_names_the_field(api, client, contact, field, value):
    entry = api.log(contact_id=contact["id"])
    new = {"type": "note", "description": "Spoke", "contact_id": contact["id"], field: value}
    assert list(errors(client.post("/api/activities", json=new))) == [field]
    assert list(errors(client.patch(f"/api/activities/{entry['id']}", json={field: value}))) == [field]


def test_needs_one_record_that_exists(api, client, contact, deal):
    for links in ({}, {"contact_id": contact["id"], "deal_id": deal["id"]}, {"contact_id": 99}, {"deal_id": 99}):
        errors(client.post("/api/activities", json={"type": "note", "description": "Spoke", **links}))
    assert client.get("/api/activities").status_code == 422
    assert client.get("/api/activities?contact_id=99").status_code == 404
    assert client.get("/api/activities?deal_id=99").status_code == 404


def test_timeline_is_newest_first_by_when_things_happened(api, contact):
    for description, day in (("Middle", 15), ("Oldest", 10), ("Newest", 20)):
        api.log(contact_id=contact["id"], description=description, happened_at=f"2026-12-{day}T09:00:00Z")
    assert descriptions(api, "contact_id", contact) == ["Newest", "Middle", "Oldest"]


def test_same_moment_puts_the_last_one_logged_first(api, contact):
    for description in ("First", "Second"):
        api.log(contact_id=contact["id"], description=description)
    assert descriptions(api, "contact_id", contact) == ["Second", "First"]


def test_logging_on_a_deal_links_its_main_contact_at_that_time(api, contact, deal):
    entry = api.log(deal_id=deal["id"], description="On the deal")
    api.move(deal, "Qualified")
    assert entry["contact_id"] == contact["id"]
    other = api.add("contacts", name="Tom")
    api.edit("deals", deal, contact_id=other["id"])
    api.log(deal_id=deal["id"], description="After the change")
    assert descriptions(api, "contact_id", contact) == ["Moved from New to Qualified", "On the deal"]
    assert descriptions(api, "contact_id", other) == ["After the change"]
    assert len(descriptions(api, "deal_id", deal)) == 3


def test_done_and_reopened(api, contact):
    entry = api.log(contact_id=contact["id"], follow_up_date="2026-12-24")
    assert api.edit("activities", entry, done=True)["done"] is True
    assert api.edit("activities", entry, description="Changed")["done"] is True
    assert api.edit("activities", entry, done=False)["done"] is False


def test_removing_the_follow_up_date_clears_done(api, contact):
    entry = api.log(contact_id=contact["id"], follow_up_date="2026-12-24", done=True)
    assert entry["done"] is True
    cleared = api.edit("activities", entry, follow_up_date=None)
    assert (cleared["follow_up_date"], cleared["done"]) == (None, False)
    assert api.edit("activities", entry, follow_up_date="2026-12-30")["done"] is False


def test_done_needs_a_follow_up(api, contact):
    entry = api.log(contact_id=contact["id"], done=True)
    assert entry["done"] is False
    assert api.edit("activities", entry, done=True)["done"] is False


def test_stage_changes_cannot_be_edited_or_deleted(api, client, deal):
    api.move(deal, "Won")
    (entry,) = api.get(f"activities?deal_id={deal['id']}")
    assert entry["type"] == "stage_change"
    for body in ({"description": "Rewritten"}, {"follow_up_date": "2026-12-30"}, {}):
        assert client.patch(f"/api/activities/{entry['id']}", json=body).status_code == 422
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 422
    assert api.get(f"activities?deal_id={deal['id']}") == [entry]
