import pytest


@pytest.fixture
def linked(api):
    organization = api.add("organizations", name="Northwind")
    contact = api.add("contacts", name="Priya", organization_id=organization["id"])
    deal = api.add("deals", name="Rollout", organization_id=organization["id"], contact_id=contact["id"])
    lone_deal = api.add("deals", name="Lone deal")
    return {
        "organization": organization,
        "contact": contact,
        "deal": deal,
        "lone_deal": lone_deal,
        "shared": api.log(deal_id=deal["id"], description="Shared"),
        "contact_only": api.log(contact_id=contact["id"], description="Contact only"),
        "deal_only": api.log(deal_id=lone_deal["id"], description="Deal only"),
    }


def impact(api, kind, record):
    return api.get(f"{kind}/{record['id']}/delete-impact")


def timeline(api, **link):
    ((field, record),) = link.items()
    return [entry["description"] for entry in api.get(f"activities?{field}_id={record['id']}")]


def test_deleting_an_organization_keeps_its_contacts_and_deals(api, linked):
    assert impact(api, "organizations", linked["organization"]) == {"contacts": 1, "deals": 1}
    api.delete("organizations", linked["organization"])
    for kind, name in (("contacts", "contact"), ("deals", "deal")):
        kept = api.open(kind, linked[name])
        assert (kept["organization_id"], kept["organization_name"]) == (None, None)
    assert api.open("deals", linked["deal"])["contact_name"] == "Priya"
    assert timeline(api, deal=linked["deal"]) == ["Shared"]


def test_deleting_a_contact_keeps_their_deals_and_shared_activities(api, client, linked):
    assert impact(api, "contacts", linked["contact"]) == {"deals": 1, "activities_kept": 1, "activities_deleted": 1}
    api.delete("contacts", linked["contact"])
    deal = api.open("deals", linked["deal"])
    assert (deal["contact_id"], deal["organization_name"]) == (None, "Northwind")
    assert timeline(api, deal=linked["deal"]) == ["Shared"]
    assert client.patch(f"/api/activities/{linked['contact_only']['id']}", json={}).status_code == 404


def test_deleting_a_deal_keeps_its_name_on_shared_activities(api, linked):
    assert impact(api, "deals", linked["deal"]) == {"activities_kept": 1, "activities_deleted": 0}
    api.delete("deals", linked["deal"])
    assert api.open("contacts", linked["contact"])["organization_name"] == "Northwind"
    assert api.open("organizations", linked["organization"])["deal_count"] == 0
    shared = next(
        e for e in api.get(f"activities?contact_id={linked['contact']['id']}") if e["description"] == "Shared"
    )
    assert (shared["deal_id"], shared["deal_name"], shared["deleted_deal_name"]) == (None, None, "Rollout")


def test_deleting_a_deal_with_no_contact_deletes_its_activities(api, client, linked):
    api.move(linked["lone_deal"], "Proposal")
    assert impact(api, "deals", linked["lone_deal"]) == {"activities_kept": 0, "activities_deleted": 2}
    api.delete("deals", linked["lone_deal"])
    assert client.patch(f"/api/activities/{linked['deal_only']['id']}", json={}).status_code == 404


def test_an_activity_goes_when_its_last_link_does(api, linked):
    api.delete("deals", linked["deal"])
    assert impact(api, "contacts", linked["contact"]) == {"deals": 0, "activities_kept": 0, "activities_deleted": 2}
    api.delete("contacts", linked["contact"])
    assert [entry["description"] for entry in api.get("dashboard")["recent_activity"]] == ["Deal only"]


def test_deleting_an_activity_leaves_its_records(api, linked):
    api.delete("activities", linked["shared"])
    assert timeline(api, deal=linked["deal"]) == []
    assert timeline(api, contact=linked["contact"]) == ["Contact only"]
