import re
from collections import Counter
from datetime import UTC, date, timedelta
from itertools import pairwise

import pytest
from sqlalchemy import select

from app import clock, seed
from app.caller import Caller
from app.db import Database, create_if_missing
from app.services.dashboard import due, months_to
from app.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY, is_late, is_open
from app.tables import SAMPLE_DATA_ID, activities, contacts, deals, organizations
from conftest import ALEX

TABLES = (organizations, contacts, deals, activities)
CALLER = Caller(ALEX, UTC)


def everything(database):
    with database.read() as connection:
        return {t.name: connection.execute(select(t).order_by(t.c.id)).all() for t in TABLES}


@pytest.fixture
def database(tmp_path):
    path = tmp_path / "seed.db"
    create_if_missing(path, seed.fill)
    opened = Database(path)
    yield opened
    opened.close()


# An ordinary day, the first of a month, the first of a year, a leap day and a month end
@pytest.fixture(params=[(2026, 12, 22), (2027, 3, 1), (2027, 1, 1), (2028, 2, 29), (2027, 5, 31)], ids=str)
def data(request, tmp_path, fake_clock):
    fake_clock.set(*request.param, 0, 5)
    path = tmp_path / "day.db"
    create_if_missing(path, seed.fill)
    opened = Database(path)
    yield everything(opened)
    opened.close()


def test_counts(data):
    assert {name: len(rows) for name, rows in data.items()} == {
        "organizations": 25,
        "contacts": 60,
        "deals": 60,
        "activities": 150,
    }
    assert len({row.industry for row in data["organizations"]}) >= 6
    assert all(row.email.endswith("@example.com") for row in data["contacts"])


def test_spread_of_statuses_stages_and_dates(data):
    today = clock.today()
    assert {row.status for row in data["contacts"]} == {"lead", "qualified", "customer"}
    assert {row.stage for row in data["deals"]} == set(STAGES)
    won = {f"{row.close_date:%Y-%m}" for row in data["deals"] if row.stage == "Won"}
    assert won == set(months_to(today))
    lost = [row.close_date for row in data["deals"] if row.stage == "Lost"]
    assert all(today - timedelta(days=365) < day <= today for day in lost)
    open_dates = [row.close_date for row in data["deals"] if is_open(row.stage) and row.close_date]
    assert max(open_dates) <= today + timedelta(days=123)
    assert max(open_dates) >= today + timedelta(days=90)
    assert 3 <= sum(is_late(row.stage, row.close_date, today) for row in data["deals"]) <= 5


def test_follow_ups(data):
    today = clock.today()
    waiting = [row.follow_up_date for row in data["activities"] if row.follow_up_date and not row.done]
    states = Counter(due(day, today) for day in waiting)
    assert states["overdue"] >= 4
    assert states["today"] == 2
    assert sum(today < day <= today + timedelta(days=14) for day in waiting) >= 6


def stages_in(description: str) -> tuple[str, str]:
    match = re.fullmatch(r"Moved from (\w+) to (\w+)", description)
    assert match, description
    return match[1], match[2]


def test_sample_records_obey_the_rules(data):
    today = clock.today()
    status = {row.id: row.status for row in data["contacts"]}
    history = {}
    for row in sorted(data["activities"], key=lambda row: row.happened_at):
        assert row.happened_at <= clock.now()
        assert row.contact_id or row.deal_id
        if row.type == "stage_change":
            history.setdefault(row.deal_id, []).append(row)
    for deal in data["deals"]:
        moves = [stages_in(row.description) for row in history.get(deal.id, [])]
        assert all(earlier[1] == later[0] for earlier, later in pairwise(moves)), deal.name
        assert not moves or moves[-1][1] == deal.stage
        if is_open(deal.stage):
            assert deal.lost_from_stage is None
            continue
        assert deal.probability == USUAL_PROBABILITY[deal.stage]
        assert deal.close_date <= today
        assert clock.today() >= history[deal.id][-1].happened_at.date() == deal.close_date
        if deal.stage == "Won":
            assert status[deal.contact_id] == "customer"
        else:
            assert deal.lost_from_stage == moves[-1][0]
    for stage in STAGES:
        positions = sorted(row.position for row in data["deals"] if row.stage == stage)
        assert positions == list(range(len(positions)))
    assert set(OPEN_STAGES) <= {row.stage for row in data["deals"]}


def test_sample_records_are_added_by_sample_data(data):
    for rows in data.values():
        assert {(row.added_by_id, row.changed_by_id) for row in rows} == {(SAMPLE_DATA_ID, SAMPLE_DATA_ID)}


def test_two_runs_on_the_same_day_match(database, fake_clock):
    before = everything(database)
    fake_clock.set(2026, 12, 22, 23, 59)
    seed.reset(database)
    assert everything(database) == before


def test_reset_works_while_another_connection_is_open(database):
    before = everything(database)
    other = Database(database.path)
    with other.write() as connection:
        connection.execute(organizations.delete())
    with other.read() as reading:
        reading.execute(select(deals)).all()
        seed.reset(database)
        assert reading.execute(select(organizations.c.id)).all()
    assert everything(other) == before
    other.close()


def test_new_records_after_a_reset_never_reuse_an_address(database):
    from app.services import records

    with database.write() as connection:
        first = records.add(connection, CALLER, organizations, {"name": "Short-lived"})
    seed.reset(database)
    with database.write() as connection:
        assert records.add(connection, CALLER, organizations, {"name": "Later"}) > first


def test_the_command_restores_the_sample_data(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "command.db"))
    # A server that doesn't exist, so any attempt to reach it would fail
    monkeypatch.setenv("DATABASE_URL", "postgresql://nobody@127.0.0.1:9/none")
    seed.main()
    seed.main()
    assert "Sample data restored" in capsys.readouterr().out
    assert date(2026, 12, 22) == clock.today()
