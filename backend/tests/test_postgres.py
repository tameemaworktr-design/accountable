"""The SQL that only Postgres gets, checked without a Postgres to run it on."""

from io import StringIO

import pytest
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import case, select, update
from sqlalchemy.dialects import postgresql

from app import db, migrate, seed
from app.tables import deals

URL = "postgresql://someone:secret@pooler.example.com:5432/postgres"


def sql(statement) -> str:
    compiled = statement.compile(
        dialect=postgresql.dialect(),
        schema_translate_map={None: db.SCHEMA},
        render_schema_translate=True,
        compile_kwargs={"literal_binds": True},
    )
    return " ".join(str(compiled).split())


@pytest.mark.parametrize("scheme", ["postgres", "postgresql"])
def test_the_connection_is_encrypted_and_works_through_either_pooler(scheme):
    engine = db.open_postgres_engine(URL.replace("postgresql", scheme))
    assert engine.dialect.driver == "psycopg"
    _, options = engine.dialect.create_connect_args(engine.url)
    assert options["sslmode"] == "require"
    assert engine.get_execution_options()["schema_translate_map"] == {None: "accountable"}
    engine.dispose()


def test_a_stricter_ssl_setting_is_kept():
    engine = db.open_postgres_engine(f"{URL}?sslmode=verify-full")
    assert engine.url.query["sslmode"] == "verify-full"
    engine.dispose()


def test_tables_are_never_in_the_schema_supabase_shows():
    assert sql(select(deals.c.id)) == "SELECT accountable.deals.id FROM accountable.deals"


def test_every_copy_of_the_app_waits_for_the_same_lock():
    assert sql(db.wait_for_turn()) == "SELECT pg_advisory_xact_lock(20261222) AS pg_advisory_xact_lock_1"


def test_the_id_counter_carries_on_after_the_sample_records():
    assert sql(seed.count_on_from_last(deals)) == (
        "SELECT setval(pg_get_serial_sequence('accountable.deals', 'id'), "
        "(SELECT max(accountable.deals.id) AS max_1 FROM accountable.deals)) AS setval_1"
    )


def test_cards_are_renumbered_in_one_statement():
    shifted = {7: 0, 8: 1}
    statement = update(deals).where(deals.c.id.in_(shifted)).values(position=case(shifted, value=deals.c.id))
    assert sql(statement) == (
        "UPDATE accountable.deals SET position=CASE accountable.deals.id WHEN 7 THEN 0 WHEN 8 THEN 1 END "
        "WHERE accountable.deals.id IN (7, 8)"
    )


def test_the_second_migration_names_the_schema_everywhere():
    output = StringIO()
    options = {"as_sql": True, "output_buffer": output, "version_table_schema": db.SCHEMA}
    script = ScriptDirectory(str(migrate.MIGRATIONS)).get_revision("0002")
    with Operations.context(MigrationContext.configure(dialect_name="postgresql", opts=options)):
        script.module.upgrade()
    written = output.getvalue()
    assert "CREATE TABLE accountable.people" in written
    assert "ALTER TABLE accountable.deals ADD COLUMN added_by_id VARCHAR REFERENCES accountable.people (id)" in written
