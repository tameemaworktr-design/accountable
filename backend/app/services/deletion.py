"""What goes and what stays when a record is deleted.

Links are cleared by the database's foreign keys. This removes the activities that would be left
with no contact or deal, and keeps a deleted deal's name on the ones that stay.
"""

from sqlalchemy import Connection, delete, func, select, update

from app.services import records
from app.services.deals import column_ids, renumber
from app.tables import activities, contacts, deals, organizations


def _count(connection: Connection, *conditions) -> int:
    return connection.execute(select(func.count()).where(*conditions)).scalar_one()


def organization_impact(connection: Connection, organization_id: int) -> dict:
    records.find(connection, organizations, organization_id)
    return {
        "contacts": _count(connection, contacts.c.organization_id == organization_id),
        "deals": _count(connection, deals.c.organization_id == organization_id),
    }


def contact_impact(connection: Connection, contact_id: int) -> dict:
    records.find(connection, contacts, contact_id)
    theirs = activities.c.contact_id == contact_id
    return {
        "deals": _count(connection, deals.c.contact_id == contact_id),
        "activities_kept": _count(connection, theirs, activities.c.deal_id.is_not(None)),
        "activities_deleted": _count(connection, theirs, activities.c.deal_id.is_(None)),
    }


def deal_impact(connection: Connection, deal_id: int) -> dict:
    records.find(connection, deals, deal_id)
    on_deal = activities.c.deal_id == deal_id
    return {
        "activities_kept": _count(connection, on_deal, activities.c.contact_id.is_not(None)),
        "activities_deleted": _count(connection, on_deal, activities.c.contact_id.is_(None)),
    }


def delete_organization(connection: Connection, organization_id: int) -> None:
    records.find(connection, organizations, organization_id)
    connection.execute(delete(organizations).where(organizations.c.id == organization_id))


def delete_contact(connection: Connection, contact_id: int) -> None:
    records.find(connection, contacts, contact_id)
    connection.execute(delete(activities).where(activities.c.contact_id == contact_id, activities.c.deal_id.is_(None)))
    connection.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_deal(connection: Connection, deal_id: int) -> None:
    deal = records.find(connection, deals, deal_id)
    on_deal = activities.c.deal_id == deal_id
    connection.execute(delete(activities).where(on_deal, activities.c.contact_id.is_(None)))
    connection.execute(update(activities).where(on_deal).values(deleted_deal_name=deal.name))
    connection.execute(delete(deals).where(deals.c.id == deal_id))
    renumber(connection, column_ids(connection, deal.stage))
