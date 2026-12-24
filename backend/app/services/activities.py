"""Notes, calls and emails, their follow-ups, and the timelines they appear in."""

from datetime import datetime

from sqlalchemy import Connection, delete, select

from app import clock
from app.caller import Caller
from app.errors import FieldError
from app.services import records
from app.services.people import author_names
from app.tables import STAGE_CHANGE, activities, contacts, deals


def activity_query():
    """Newest first, by when things happened."""
    return (
        select(
            activities,
            *author_names(activities),
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .order_by(activities.c.happened_at.desc(), activities.c.id.desc())
    )


def timeline(connection: Connection, contact_id: int | None, deal_id: int | None):
    if deal_id is not None and contact_id is None:
        records.find(connection, deals, deal_id)
        return connection.execute(activity_query().where(activities.c.deal_id == deal_id)).all()
    if contact_id is not None and deal_id is None:
        records.find(connection, contacts, contact_id)
        return connection.execute(activity_query().where(activities.c.contact_id == contact_id)).all()
    raise FieldError("contact_id", "Ask for one contact's timeline or one deal's.")


def open_activity(connection: Connection, activity_id: int):
    records.find(connection, activities, activity_id)
    return connection.execute(activity_query().where(activities.c.id == activity_id)).one()


def _check_happened(happened_at: datetime | None) -> None:
    if happened_at is None:
        raise FieldError("happened_at", "Enter when this happened.")
    if happened_at > clock.now():
        raise FieldError("happened_at", "This can't be in the future. Use a follow-up date for what's next.")


def log_activity(connection: Connection, caller: Caller, sent: dict) -> int:
    contact_id, deal_id = sent.get("contact_id"), sent.get("deal_id")
    if (contact_id is None) == (deal_id is None):
        raise FieldError("contact_id", "Log an activity on one contact or one deal.")
    records.check_link(connection, contacts, "contact_id", sent)
    records.check_link(connection, deals, "deal_id", sent)
    if deal_id is not None:
        # Linked to the main contact at this moment, and it stays with them if that changes later
        contact_id = records.find(connection, deals, deal_id).contact_id
    values = {**sent, "contact_id": contact_id}
    if values.get("happened_at") is None:
        values["happened_at"] = clock.now()
    _check_happened(values["happened_at"])
    values["done"] = values.get("done", False) and values.get("follow_up_date") is not None
    return records.add(connection, caller, activities, values)


def _find_logged(connection: Connection, activity_id: int):
    row = records.find(connection, activities, activity_id)
    if row.type == STAGE_CHANGE:
        raise FieldError("type", "Stage changes are a record of what happened, so they can't be changed.")
    return row


def edit_activity(connection: Connection, caller: Caller, activity_id: int, sent: dict) -> None:
    before = _find_logged(connection, activity_id)
    if "happened_at" in sent:
        _check_happened(sent["happened_at"])
    follow_up_date = sent.get("follow_up_date", before.follow_up_date)
    done = sent.get("done", before.done) and follow_up_date is not None
    records.edit(connection, caller, activities, activity_id, {**sent, "done": done})


def delete_activity(connection: Connection, activity_id: int) -> None:
    _find_logged(connection, activity_id)
    connection.execute(delete(activities).where(activities.c.id == activity_id))
