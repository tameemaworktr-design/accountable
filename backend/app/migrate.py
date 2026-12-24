"""Brings a database's tables up to date, using the steps in app/migrations/versions."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Connection, inspect

MIGRATIONS = Path(__file__).with_name("migrations")
FIRST = "0001"


def _config(connection: Connection | None = None, schema: str | None = None) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS).replace("%", "%%"))
    config.attributes.update(connection=connection, schema=schema)
    return config


def has_records_tables(connection: Connection, schema: str | None = None) -> bool:
    return inspect(connection).has_table("organizations", schema=schema)


def is_up_to_date(connection: Connection, schema: str | None = None) -> bool:
    current = MigrationContext.configure(connection, opts={"version_table_schema": schema}).get_current_revision()
    return current == ScriptDirectory.from_config(_config()).get_current_head()


def upgrade(connection: Connection, schema: str | None = None) -> None:
    config = _config(connection, schema)
    current = MigrationContext.configure(connection, opts={"version_table_schema": schema}).get_current_revision()
    if current is None and has_records_tables(connection, schema):
        # Made before migrations were added, with the tables the first one creates
        command.stamp(config, FIRST)
    command.upgrade(config, "head")
