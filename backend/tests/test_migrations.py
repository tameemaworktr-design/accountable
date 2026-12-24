import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import insert, inspect, select

from app import clock, db, migrate
from app.db import Database, create_if_missing, open_engine, open_local, update_if_old
from app.tables import BEFORE_SIGN_IN_ID, activities, contacts, deals, metadata, organizations, people

RECORDS = (organizations, contacts, deals, activities)
AUTHORS = ("added_by_id", "changed_by_id")


def before_this_change(table):
    return [column for column in table.columns if column.name not in AUTHORS]


def never(_connection) -> None:
    pytest.fail("An existing database was filled again")


def rows(path, table) -> list[dict]:
    engine = open_engine(path)
    try:
        with engine.connect() as connection:
            query = select(*before_this_change(table)).order_by(table.c.id)
            return [dict(row._mapping) for row in connection.execute(query)]
    finally:
        engine.dispose()


@pytest.fixture
def old_database(tmp_path):
    """A file made before migrations existed, with linked records and no note of its version."""
    path = tmp_path / "old.db"
    engine = open_engine(path)
    now = clock.now()
    with engine.begin() as connection:
        command.upgrade(migrate._config(connection), migrate.FIRST)
        connection.execute(insert(organizations).values(id=4, name="Northwind", created_at=now))
        connection.execute(
            insert(contacts).values(id=5, name="Priya", status="lead", organization_id=4, created_at=now)
        )
        deal = {"id": 6, "name": "Rollout", "stage": "New", "probability": 10, "position": 0}
        connection.execute(insert(deals).values(**deal, organization_id=4, contact_id=5, created_at=now))
        entry = {"type": "note", "description": "Spoke", "happened_at": now, "created_at": now}
        connection.execute(insert(activities).values(id=7, contact_id=5, deal_id=6, **entry))
        MigrationContext.configure(connection)._version.drop(connection)
    engine.dispose()
    return path


def test_a_new_database_matches_the_tables_in_the_code(empty_database):
    engine = open_engine(empty_database)
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), metadata) == []
        assert migrate.is_up_to_date(connection)
    engine.dispose()


def test_an_older_database_keeps_every_record_and_link(old_database):
    before = {table.name: rows(old_database, table) for table in RECORDS}
    assert all(before.values())
    assert update_if_old(old_database)
    assert {table.name: rows(old_database, table) for table in RECORDS} == before
    engine = open_engine(old_database)
    with engine.connect() as connection:
        for table in RECORDS:
            [row] = connection.execute(select(table.c.added_by_id, table.c.changed_by_id))
            assert tuple(row) == (BEFORE_SIGN_IN_ID, BEFORE_SIGN_IN_ID)
        assert connection.scalar(select(people.c.name)) == "Before sign-in"
    engine.dispose()


def test_starting_twice_changes_nothing(old_database):
    open_local(old_database, never).close()
    after_first = old_database.read_bytes()
    open_local(old_database, never).close()
    assert old_database.read_bytes() == after_first


def test_an_interrupted_upgrade_leaves_the_old_file_as_it_was(old_database, monkeypatch):
    before = old_database.read_bytes()

    def fail_partway(connection):
        connection.execute(organizations.delete())
        raise KeyboardInterrupt

    with monkeypatch.context() as patched:
        patched.setattr(db.migrate, "upgrade", fail_partway)
        with pytest.raises(KeyboardInterrupt):
            update_if_old(old_database)
    assert old_database.read_bytes() == before
    assert update_if_old(old_database)


def test_foreign_keys_still_work_after_an_upgrade(old_database):
    update_if_old(old_database)
    database = Database(old_database)
    with database.write() as connection:
        connection.execute(organizations.delete())
        assert connection.scalar(select(contacts.c.organization_id)) is None
        assert {key["referred_table"] for key in inspect(connection).get_foreign_keys("contacts")} == {
            "organizations",
            "people",
        }
    database.close()


def test_a_new_file_is_only_made_once(tmp_path):
    path = tmp_path / "new.db"
    assert create_if_missing(path, lambda connection: None)
    assert not create_if_missing(path, never)
    assert not update_if_old(path)
