"""Everything that happens when a deal is added, edited or moved."""

from datetime import date

from sqlalchemy import Connection, case, func, select, update

from app import clock
from app.caller import Caller
from app.errors import FieldError
from app.services import records
from app.services.people import author_names
from app.stages import LOST, NEW, USUAL_PROBABILITY, WON, expected_revenue, is_late, is_open
from app.tables import STAGE_CHANGE, activities, contacts, deals, organizations


def stage_rules(before, sent: dict, today: date) -> dict:
    """The one place that decides a deal's stage, probability and dates (STG-1, STG-2, STG-4).

    `before` is the deal as stored, or None for a new one. `sent` holds only the fields the user
    sent, so a field left out can be told apart from one that was cleared.
    """
    stage = sent.get("stage", before.stage if before else NEW)
    arriving = before is None or stage != before.stage
    usual = USUAL_PROBABILITY[stage]
    result: dict = {**sent, "stage": stage}

    if "probability" in sent and sent["probability"] is None and before is not None:
        raise FieldError("probability", "Enter a whole number from 0 to 100.")
    probability = sent.get("probability")
    if not is_open(stage) and probability not in (None, usual):
        raise FieldError("probability", f"A deal at {stage} is always {usual}%.")
    if probability is None:
        result["probability"] = usual if arriving else before.probability

    if "close_date" not in sent:
        if not arriving:
            result["close_date"] = before.close_date
        elif not is_open(stage):
            result["close_date"] = today
        else:
            # Moving between open stages keeps the date. Reopening clears it.
            result["close_date"] = before.close_date if before and is_open(before.stage) else None
    # A date saved earlier isn't checked again, as the computer's own date can go back
    if not is_open(stage) and (arriving or "close_date" in sent):
        if result["close_date"] is None:
            raise FieldError("close_date", "Enter the date this deal closed.")
        if result["close_date"] > today:
            raise FieldError("close_date", "The date a deal closed can't be in the future.")

    if stage != LOST:
        result["lost_from_stage"] = None
    elif arriving:
        result["lost_from_stage"] = before.stage if before and is_open(before.stage) else None
    return result


def _after_stage_change(connection: Connection, caller: Caller, deal_id: int, before) -> None:
    """Records the change in the timeline, and makes a won deal's main contact a customer."""
    deal = records.find(connection, deals, deal_id)
    if before is not None and before.stage == deal.stage:
        return
    if before is not None:
        entry = {
            "type": STAGE_CHANGE,
            "description": f"Moved from {before.stage} to {deal.stage}",
            "contact_id": deal.contact_id,
            "deal_id": deal.id,
            "happened_at": clock.now(),
            "done": False,
        }
        records.add(connection, caller, activities, entry)
    if deal.stage != WON or deal.contact_id is None:
        return
    if records.find(connection, contacts, deal.contact_id).status != "customer":
        records.edit(connection, caller, contacts, deal.contact_id, {"status": "customer"})


def column_ids(connection: Connection, stage: str) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return list(connection.scalars(query))


def renumber(connection: Connection, ids: list[int]) -> None:
    """Sends one statement however many cards shift, as each one can cross a network."""
    rows = connection.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(ids)))
    stored = {row.id: row.position for row in rows}
    shifted = {deal_id: position for position, deal_id in enumerate(ids) if stored[deal_id] != position}
    if shifted:
        connection.execute(
            update(deals).where(deals.c.id.in_(shifted)).values(position=case(shifted, value=deals.c.id))
        )


def _place(connection: Connection, deal_id: int, stage: str, before_deal_id: int | None) -> None:
    """Puts a deal in its column ahead of another one, or at the end when that's None."""
    ids = [i for i in column_ids(connection, stage) if i != deal_id]
    if before_deal_id is None:
        ids.append(deal_id)
    elif before_deal_id in ids:
        ids.insert(ids.index(before_deal_id), deal_id)
    else:
        raise FieldError("before_deal_id", "The board has changed since this card was picked up.")
    renumber(connection, ids)


def _place_at_top(connection: Connection, deal_id: int, stage: str) -> None:
    others = [i for i in column_ids(connection, stage) if i != deal_id]
    renumber(connection, [deal_id, *others])


def _check_links(connection: Connection, values: dict) -> None:
    records.check_link(connection, organizations, "organization_id", values)
    records.check_link(connection, contacts, "contact_id", values)


def add_deal(connection: Connection, caller: Caller, sent: dict) -> int:
    _check_links(connection, sent)
    values = stage_rules(None, sent, caller.today())
    # Starts past the end of the column, then moves to the top with the rest renumbered
    end = connection.scalar(select(func.count()).where(deals.c.stage == values["stage"]))
    deal_id = records.add(connection, caller, deals, {**values, "position": end})
    _place_at_top(connection, deal_id, values["stage"])
    _after_stage_change(connection, caller, deal_id, None)
    return deal_id


def edit_deal(connection: Connection, caller: Caller, deal_id: int, sent: dict) -> None:
    before = records.find(connection, deals, deal_id)
    _check_links(connection, sent)
    values = stage_rules(before, sent, caller.today())
    records.edit(connection, caller, deals, deal_id, values)
    if values["stage"] != before.stage:
        _place_at_top(connection, deal_id, values["stage"])
        renumber(connection, column_ids(connection, before.stage))
    _after_stage_change(connection, caller, deal_id, before)


def move_deal(connection: Connection, caller: Caller, deal_id: int, stage: str, before_deal_id: int | None) -> None:
    before = records.find(connection, deals, deal_id)
    values = stage_rules(before, {"stage": stage}, caller.today())
    records.edit(connection, caller, deals, deal_id, values)
    _place(connection, deal_id, stage, before_deal_id)
    if stage != before.stage:
        renumber(connection, column_ids(connection, before.stage))
    _after_stage_change(connection, caller, deal_id, before)


def deal_query():
    return (
        select(
            deals,
            *author_names(deals),
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .order_by(deals.c.position, deals.c.id)
    )


def _with_figures(row, today: date) -> dict:
    return {
        **row._mapping,
        "expected_revenue": expected_revenue(row.value, row.probability),
        "late": is_late(row.stage, row.close_date, today),
    }


def list_deals(connection: Connection, today: date) -> list[dict]:
    return [_with_figures(row, today) for row in connection.execute(deal_query())]


def open_deal(connection: Connection, deal_id: int, today: date) -> dict:
    records.find(connection, deals, deal_id)
    return _with_figures(connection.execute(deal_query().where(deals.c.id == deal_id)).one(), today)
