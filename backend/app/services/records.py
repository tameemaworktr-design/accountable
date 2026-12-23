"""Small steps shared by the services, plus organizations and contacts, which have few rules."""

from sqlalchemy import Connection, Table, func, insert, select, update

from app import clock
from app.errors import FieldError, NotFound
from app.stages import OPEN_STAGES
from app.tables import contacts, deals, organizations

KINDS = {organizations: "organization", contacts: "contact", deals: "deal"}


def find(connection: Connection, table: Table, record_id: int):
    """The record as stored, or the "no longer exists" answer."""
    row = connection.execute(select(table).where(table.c.id == record_id)).one_or_none()
    if row is None:
        raise NotFound(KINDS.get(table, "activity"))
    return row


def check_link(connection: Connection, table: Table, field: str, values: dict) -> None:
    linked_id = values.get(field)
    if linked_id is None:
        return
    if connection.scalar(select(table.c.id).where(table.c.id == linked_id)) is None:
        raise FieldError(field, f"That {KINDS[table]} no longer exists.")


def add(connection: Connection, table: Table, values: dict) -> int:
    statement = insert(table).values(created_at=clock.now(), **values).returning(table.c.id)
    return connection.execute(statement).scalar_one()


def edit(connection: Connection, table: Table, record_id: int, changes: dict) -> None:
    find(connection, table, record_id)
    if changes:
        connection.execute(update(table).where(table.c.id == record_id).values(changes))


def organization_query():
    contact_count = select(func.count()).where(contacts.c.organization_id == organizations.c.id).scalar_subquery()
    of_this = deals.c.organization_id == organizations.c.id
    deal_count = select(func.count()).select_from(deals).where(of_this).scalar_subquery()
    open_value = (
        select(func.coalesce(func.sum(deals.c.value), 0))
        .where(of_this, deals.c.stage.in_(OPEN_STAGES))
        .scalar_subquery()
    )
    return select(
        organizations,
        contact_count.label("contact_count"),
        deal_count.label("deal_count"),
        open_value.label("open_deal_value"),
    ).order_by(organizations.c.id)


def contact_query():
    return (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .order_by(contacts.c.id)
    )


def open_organization(connection: Connection, record_id: int):
    find(connection, organizations, record_id)
    return connection.execute(organization_query().where(organizations.c.id == record_id)).one()


def open_contact(connection: Connection, record_id: int):
    find(connection, contacts, record_id)
    return connection.execute(contact_query().where(contacts.c.id == record_id)).one()


def save_contact(connection: Connection, values: dict, record_id: int | None = None) -> int:
    check_link(connection, organizations, "organization_id", values)
    if record_id is None:
        return add(connection, contacts, values)
    edit(connection, contacts, record_id, values)
    return record_id
