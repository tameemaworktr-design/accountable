"""Makes a database with 500 of each record, for the speed test.

Run with ACCOUNTABLE_DB set: python tests/bulk_data.py
"""

import sys
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import Connection, insert

from app import clock, config
from app.db import create_if_missing
from app.seed import AUTHORS, SAMPLE_DATA
from app.services.people import remember
from app.stages import LOST, STAGES, USUAL_PROBABILITY, WON, is_open
from app.tables import CONTACT_STATUSES, LOGGED_TYPES, activities, contacts, deals, organizations

COUNT = 500


def fill(connection: Connection) -> None:
    remember(connection, SAMPLE_DATA)
    now, today = clock.now(), clock.today()
    numbers = range(1, COUNT + 1)
    stage = {i: STAGES[i % len(STAGES)] for i in numbers}
    connection.execute(
        insert(organizations),
        [
            {"id": i, "name": f"Organization {i:03d}", "industry": f"Industry {i % 9}", **AUTHORS, "created_at": now}
            for i in numbers
        ],
    )
    connection.execute(
        insert(contacts),
        [
            {
                "id": i,
                "name": f"Contact {i:03d}",
                "email": f"contact{i}@example.com",
                "organization_id": i,
                "status": "customer" if stage[i] == WON else CONTACT_STATUSES[i % 2],
                **AUTHORS,
                "created_at": now,
            }
            for i in numbers
        ],
    )
    connection.execute(
        insert(deals),
        [
            {
                "id": i,
                "name": f"Deal {i:03d}",
                "organization_id": i,
                "contact_id": i,
                "stage": stage[i],
                "value": i * 100,
                "probability": USUAL_PROBABILITY[stage[i]],
                "close_date": today + timedelta(days=i % 90 - 5)
                if is_open(stage[i])
                else today - timedelta(days=i % 330),
                "lost_from_stage": "Proposal" if stage[i] == LOST else None,
                "position": (i - 1) // len(STAGES),
                **AUTHORS,
                "created_at": now,
            }
            for i in numbers
        ],
    )
    connection.execute(
        insert(activities),
        [
            {
                "id": i,
                "type": LOGGED_TYPES[i % 3],
                "description": f"Activity {i:03d}",
                # Half are on one contact and deal, so their pages have a long timeline too
                "contact_id": 1 if i % 2 else i,
                "deal_id": 1 if i % 2 else i,
                "happened_at": now - timedelta(hours=i),
                "follow_up_date": today + timedelta(days=i % 40 - 10) if i % 4 == 0 else None,
                **AUTHORS,
                "created_at": now,
            }
            for i in numbers
        ],
    )


if __name__ == "__main__":
    if not create_if_missing(config.local_database_path(), fill):
        sys.exit("That database already exists. Give ACCOUNTABLE_DB a new path.")
