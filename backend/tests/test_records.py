import pytest

from conftest import errors

FULL = {
    "organizations": {
        "name": "Northwind Trading",
        "website": "https://northwind.example.com",
        "industry": "Retail",
        "notes": "Two lines\nof notes",
    },
    "contacts": {
        "name": "Priya Raman",
        "email": "priya@example.com",
        "phone": "(212) 555-0100",
        "job_title": "Buyer",
        "status": "qualified",
    },
    "deals": {
        "name": "Rollout",
        "stage": "Proposal",
        "value": 48000,
        "probability": 60,
        "close_date": "2027-01-15",
    },
}
KINDS = list(FULL)


@pytest.mark.parametrize("kind", KINDS)
def test_add_open_edit_list_and_delete(api, client, kind):
    added = api.add(kind, **FULL[kind])
    assert FULL[kind].items() <= added.items()
    assert api.open(kind, added) == added
    edited = api.edit(kind, added, name="  New name ")
    assert edited == {**added, "name": "New name"}
    assert api.get(kind) == [edited]
    api.delete(kind, added)
    assert api.get(kind) == []


@pytest.mark.parametrize("kind", KINDS)
def test_only_the_name_is_required(client, kind):
    assert client.post(f"/api/{kind}", json={"name": "Just a name"}).status_code == 201
    for bad in ({}, {"name": ""}, {"name": "   "}, {"name": None}):
        assert errors(client.post(f"/api/{kind}", json=bad)) == {"name": "Enter a name."}


def test_defaults(api):
    assert api.add("contacts")["status"] == "lead"
    deal = api.add("deals")
    assert (deal["stage"], deal["probability"], deal["value"], deal["close_date"]) == ("New", 10, None, None)


@pytest.mark.parametrize("kind", KINDS)
def test_not_sent_and_blank_are_different(api, kind):
    record = api.add(kind, **FULL[kind])
    field = {"organizations": "notes", "contacts": "email", "deals": "value"}[kind]
    assert api.edit(kind, record, name="Renamed")[field] == FULL[kind][field]
    assert api.edit(kind, record, **{field: None})[field] is None
    assert api.edit(kind, record)["name"] == "Renamed"


@pytest.mark.parametrize(
    ("kind", "field", "value"),
    [
        ("organizations", "website", "not a site"),
        ("organizations", "website", "https://"),
        ("organizations", "website", "https://[broken"),
        ("organizations", "name", "x" * 201),
        ("contacts", "email", "priya"),
        ("contacts", "email", "priya@nowhere"),
        ("contacts", "status", "friend"),
        ("contacts", "organization_id", 999),
        ("deals", "stage", "Maybe"),
        ("deals", "value", -1),
        ("deals", "value", 1_000_000_001),
        ("deals", "value", 12.5),
        ("deals", "probability", 101),
        ("deals", "probability", -1),
        ("deals", "close_date", "2027-02-30"),
        ("deals", "organization_id", 999),
        ("deals", "contact_id", 999),
        ("deals", "contact_id", 2**70),
        ("deals", "position", 3),
    ],
)
def test_bad_input_names_the_field(api, client, kind, field, value):
    record = api.add(kind)
    for answer in (
        client.post(f"/api/{kind}", json={"name": "Test", field: value}),
        client.patch(f"/api/{kind}/{record['id']}", json={field: value}),
    ):
        assert list(errors(answer)) == [field]
        assert errors(answer)[field].endswith(".")
    assert api.get(kind) == [record]


@pytest.mark.parametrize(
    "link",
    [
        "javascript:alert(1)",
        "JavaScript:alert(1)",
        " javascript:1",
        "data:text/html,hi",
        "file:///c:/x",
        "ftp://a.example.com",
    ],
)
def test_links_that_are_not_web_pages_are_refused(client, link):
    assert list(errors(client.post("/api/organizations", json={"name": "Test", "website": link}))) == ["website"]


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("www.example.com", "https://www.example.com"),
        ("example.com:8080/a?b=c", "https://example.com:8080/a?b=c"),
        ("http://example.com", "http://example.com"),
        ("  ", None),
    ],
)
def test_website_gets_https_when_missing(api, typed, saved):
    assert api.add("organizations", website=typed)["website"] == saved


@pytest.mark.parametrize("kind", KINDS)
def test_missing_record_is_404(client, kind):
    for answer in (
        client.get(f"/api/{kind}/999"),
        client.patch(f"/api/{kind}/999", json={"name": "Test"}),
        client.delete(f"/api/{kind}/999"),
        client.get(f"/api/{kind}/999/delete-impact"),
    ):
        assert answer.status_code == 404
        assert "no longer exists" in answer.json()["message"]


@pytest.mark.parametrize("record_id", [2**31, 2**63 - 1])
def test_an_id_too_large_for_postgres_is_missing(client, record_id):
    assert client.get(f"/api/deals/{record_id}").status_code == 404
    assert errors(client.post("/api/deals", json={"name": "Test", "contact_id": record_id})) == {
        "contact_id": "That contact no longer exists."
    }


def test_text_postgres_cannot_store_is_cleaned(api):
    assert api.add("contacts", name="Pri\0ya")["name"] == "Priya"


def test_linked_names_and_organization_figures(api):
    organization = api.add("organizations", name="Northwind")
    contact = api.add("contacts", name="Priya", organization_id=organization["id"])
    links = {"organization_id": organization["id"], "contact_id": contact["id"]}
    api.add("deals", value=1000, **links)
    api.add("deals", value=None, **links)
    api.add("deals", value=5000, stage="Won", **links)
    deal = api.get("deals")[0]
    assert (deal["organization_name"], deal["contact_name"]) == ("Northwind", "Priya")
    assert api.get("contacts")[0]["organization_name"] == "Northwind"
    opened = api.open("organizations", organization)
    assert (opened["contact_count"], opened["deal_count"], opened["open_deal_value"]) == (1, 3, 1000)
