"""Fills the database with sample data, and puts it back when run as a command."""

from datetime import date, datetime, time, timedelta
from itertools import pairwise

from sqlalchemy import Connection, delete, func, insert, select

from app import clock, config, sample_data
from app.caller import Person
from app.db import SCHEMA, Database, create_if_missing, update_if_old
from app.services.people import remember
from app.stages import LOST, OPEN_STAGES, USUAL_PROBABILITY, WON
from app.tables import SAMPLE_DATA_ID, STAGE_CHANGE, activities, contacts, deals, organizations

TABLES = (organizations, contacts, deals, activities)
SAMPLE_DATA = Person(SAMPLE_DATA_ID, "Sample data", None)
AUTHORS = {"added_by_id": SAMPLE_DATA_ID, "changed_by_id": SAMPLE_DATA_ID}


def _moment(day: date, at: str) -> datetime:
    """Midnight for anything that lands on today, so nothing has happened in the future."""
    return clock.local_to_utc(day, time(0) if day >= clock.today() else time.fromisoformat(at))


def _month_day(today: date, months_ago: int, day: int) -> date:
    """A day in an earlier month, or for this month, one that has already come."""
    if months_ago == 0:
        return today.replace(day=max(1, min(day, today.day - 1)))
    month_index = today.year * 12 + today.month - 1 - months_ago
    return date(month_index // 12, month_index % 12 + 1, day)


def _stages_passed(added_at: str, last_open: str, stage: str) -> list[str]:
    passed = list(OPEN_STAGES[OPEN_STAGES.index(added_at) : OPEN_STAGES.index(last_open) + 1])
    return passed if stage == last_open else [*passed, stage]


def _phone(number: int) -> str:
    # 555-0100 to 555-0199 are set aside for invented numbers
    return f"({212 + number % 7 * 101}) 555-01{number:02d}"


def _email(name: str) -> str:
    return name.removeprefix("Dr. ").lower().replace(" ", ".") + "@example.com"


class _Builder:
    def __init__(self) -> None:
        self.today = clock.today()
        self.organization_ids = {row[0]: i for i, row in enumerate(sample_data.ORGANIZATIONS, 1)}
        self.contact_ids = {row[0]: i for i, row in enumerate(sample_data.CONTACTS, 1)}
        self.deals: list[dict] = []
        self.activities: list[dict] = []

    def ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    def add_deal(
        self, name, organization, contact, stage, value, probability, close_date, added_at, last_open, last_move
    ) -> None:
        number = len(self.deals) + 1
        contact_id = self.contact_ids.get(contact)
        passed = _stages_passed(added_at, last_open, stage)
        gap = 6 + number * 3 % 8
        moves = list(pairwise(passed))
        for back, (before, after) in enumerate(reversed(moves)):
            hour, minute = 9 + (number + back * 3) % 8, number * 7 % 60
            self.add_activity(
                STAGE_CHANGE,
                f"Moved from {before} to {after}",
                _moment(last_move - timedelta(days=gap * back), f"{hour:02d}:{minute:02d}"),
                contact_id,
                number,
            )
        self.deals.append(
            {
                "id": number,
                "name": name,
                "organization_id": self.organization_ids.get(organization),
                "contact_id": contact_id,
                "stage": stage,
                "value": value,
                "probability": USUAL_PROBABILITY[stage] if probability is None else probability,
                "close_date": close_date,
                "lost_from_stage": last_open if stage == LOST else None,
                "position": sum(deal["stage"] == stage for deal in self.deals),
                **AUTHORS,
                "created_at": _moment(last_move - timedelta(days=gap * max(1, len(moves)) + 20), "09:00"),
            }
        )

    def add_activity(self, kind, description, happened_at, contact_id, deal_id=None, follow_up=None, done=False):
        self.activities.append(
            {
                "type": kind,
                "description": description,
                "happened_at": happened_at,
                "contact_id": contact_id,
                "deal_id": deal_id,
                "follow_up_date": None if follow_up is None else self.today + timedelta(days=follow_up),
                "done": done,
                **AUTHORS,
                "created_at": happened_at,
            }
        )

    def build(self) -> None:
        for i, row in enumerate(sample_data.OPEN_DEALS):
            name, organization, contact, stage, value, probability, closes_in, added_at = row
            close_date = None if closes_in is None else self.today + timedelta(days=closes_in)
            last_move = self.ago(1 + i * 5 % 17)
            self.add_deal(
                name, organization, contact, stage, value, probability, close_date, added_at, stage, last_move
            )
        for i, (name, organization, contact, value, when, added_at) in enumerate(sample_data.WON_DEALS):
            closed = _month_day(self.today, *when)
            self.add_deal(name, organization, contact, WON, value, None, closed, added_at, "Negotiation", closed)
            self.add_closing_note(sample_data.BEFORE_WINNING, i, closed)
        for i, (name, organization, contact, value, days, added_at, last_open) in enumerate(sample_data.LOST_DEALS):
            closed = self.ago(days)
            self.add_deal(name, organization, contact, LOST, value, None, closed, added_at, last_open, closed)
            self.add_closing_note(sample_data.BEFORE_LOSING, i, closed)

        by_name = {deal["name"]: deal for deal in self.deals}
        for name, kind, text, days, at, follow_up, done in sample_data.DEAL_ACTIVITIES:
            deal = by_name[name]
            moment = _moment(self.ago(days), at)
            self.add_activity(kind, text, moment, deal["contact_id"], deal["id"], follow_up, done)
        for name, kind, text, days, at, follow_up, done in sample_data.CONTACT_ACTIVITIES:
            moment = _moment(self.ago(days), at)
            self.add_activity(kind, text, moment, self.contact_ids[name], follow_up=follow_up, done=done)
        # Oldest first, so ids run in the order things happened
        self.activities.sort(key=lambda activity: activity["happened_at"])

    def add_closing_note(self, notes: list[tuple[str, str]], number: int, closed: date) -> None:
        kind, text = notes[number % len(notes)]
        deal = self.deals[-1]
        moment = _moment(closed - timedelta(days=2 + number % 3), "15:30")
        self.add_activity(kind, text, moment, deal["contact_id"], deal["id"])


def fill(connection: Connection) -> None:
    remember(connection, SAMPLE_DATA)
    builder = _Builder()
    builder.build()
    start = _moment(builder.ago(400), "09:00")
    customers = {deal["contact_id"] for deal in builder.deals if deal["stage"] == WON}
    connection.execute(
        insert(organizations),
        [
            {
                "id": i,
                "name": name,
                "industry": industry,
                "website": f"https://{website}.example.com",
                "notes": notes,
                **AUTHORS,
                "created_at": start + timedelta(days=i),
            }
            for i, (name, industry, website, notes) in enumerate(sample_data.ORGANIZATIONS, 1)
        ],
    )
    connection.execute(
        insert(contacts),
        [
            {
                "id": i,
                "name": name,
                "job_title": job_title,
                "email": _email(name),
                "phone": _phone(i),
                "organization_id": builder.organization_ids.get(organization),
                "status": "customer" if i in customers else status,
                **AUTHORS,
                "created_at": start + timedelta(days=i),
            }
            for i, (name, job_title, organization, status) in enumerate(sample_data.CONTACTS, 1)
        ],
    )
    connection.execute(insert(deals), builder.deals)
    connection.execute(insert(activities), [{"id": i, **row} for i, row in enumerate(builder.activities, 1)])
    if connection.dialect.name == "postgresql":
        for table in TABLES:
            connection.execute(count_on_from_last(table))


def count_on_from_last(table):
    """Postgres doesn't notice ids that were given to it, so its counter would start again at 1."""
    counter = func.pg_get_serial_sequence(f"{SCHEMA}.{table.name}", "id")
    return select(func.setval(counter, select(func.max(table.c.id)).scalar_subquery()))


def reset(database: Database) -> None:
    """Replaces every record in one transaction. The file stays, as Windows can't delete one in use."""
    with database.write() as connection:
        for table in reversed(TABLES):
            connection.execute(delete(table))
        fill(connection)


def main() -> None:
    """Always the local file. It never looks at DATABASE_URL, so it can't reset the team's records."""
    path = config.local_database_path()
    if not create_if_missing(path, fill):
        update_if_old(path)
        database = Database(path)
        try:
            reset(database)
        finally:
            database.close()
    print("Sample data restored. If Accountable is open in a browser, refresh the page.")


if __name__ == "__main__":
    main()
