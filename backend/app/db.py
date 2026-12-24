"""The database: connections, transactions, and creating or updating it when the app starts.

Local work and the tests use a SQLite file. The shared app uses Postgres on Supabase.
"""

import os
import shutil
import sqlite3
import threading
from collections.abc import Callable, Generator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import URL, Connection, Engine, create_engine, event, func, make_url, select
from sqlalchemy.schema import CreateSchema

from app import migrate

BUSY_TIMEOUT_SECONDS = 30
# Not "public", which Supabase can show to anyone who has the publishable key
SCHEMA = "accountable"
# Any fixed number will do, as long as every copy of the app asks for the same one
ONE_WRITER_LOCK = 20261222

Fill = Callable[[Connection], None]


def open_engine(path: Path) -> Engine:
    # IMMEDIATE takes the write lock when a change starts. If the reset command is writing,
    # the change waits its turn instead of failing.
    engine = create_engine(
        URL.create("sqlite", database=str(path)),
        connect_args={"timeout": BUSY_TIMEOUT_SECONDS, "isolation_level": "IMMEDIATE"},
    )

    @event.listens_for(engine, "connect")
    def switch_on_foreign_keys(connection: sqlite3.Connection, _record) -> None:
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)

    return engine


def open_postgres_engine(url: str) -> Engine:
    address = make_url(url).set(drivername="postgresql+psycopg")
    if "sslmode" not in address.query:
        address = address.update_query_dict({"sslmode": "require"})
    return create_engine(
        address,
        # A connection left idle can be closed at the other end, so each is tried before it's used
        pool_pre_ping=True,
        # Supabase's transaction pooler can't keep prepared statements
        connect_args={"prepare_threshold": None},
        execution_options={"schema_translate_map": {None: SCHEMA}},
    )


class Database:
    """A SQLite file."""

    def __init__(self, path: Path):
        self.path = path
        self.engine = open_engine(path)
        self._one_writer = threading.Lock()

    @contextmanager
    def read(self) -> Generator[Connection]:
        with self.engine.connect() as connection:
            yield connection

    @contextmanager
    def write(self) -> Generator[Connection]:
        """Everything inside is saved together, or not at all if anything fails.

        Rules read a record before changing it, so only one change runs at a time.
        """
        with self._one_writer, self.engine.begin() as connection:
            self._take_turn(connection)
            yield connection

    def _take_turn(self, connection: Connection) -> None:
        """SQLite lets only one connection write, so there is nothing more to wait for."""

    def close(self) -> None:
        self.engine.dispose()


def wait_for_turn():
    """Held until the change is saved, by whichever copy of the app is writing."""
    return select(func.pg_advisory_xact_lock(ONE_WRITER_LOCK))


class PostgresDatabase(Database):
    def __init__(self, url: str):
        self.engine = open_postgres_engine(url)
        self._one_writer = threading.Lock()

    def _take_turn(self, connection: Connection) -> None:
        connection.execute(wait_for_turn())


def create_if_missing(path: Path, fill: Fill) -> bool:
    """Build a new database beside the real path, then rename it once it is complete.

    An interrupted first start leaves only the temporary file, which the next start replaces.
    """
    if path.exists():
        return False
    path.parent.mkdir(parents=True, exist_ok=True)

    def build(connection: Connection) -> None:
        migrate.upgrade(connection)
        fill(connection)

    _finish_beside(path, build)
    return True


def update_if_old(path: Path) -> bool:
    """Bring an older database up to date on a copy, so an interruption leaves the original alone."""
    engine = open_engine(path)
    try:
        with engine.connect() as connection:
            if migrate.is_up_to_date(connection):
                return False
    finally:
        engine.dispose()
    _finish_beside(path, migrate.upgrade, start_from=path)
    return True


def _finish_beside(path: Path, work: Fill, start_from: Path | None = None) -> None:
    unfinished = path.with_name(path.name + ".new.db")
    unfinished.unlink(missing_ok=True)
    if start_from:
        shutil.copyfile(start_from, unfinished)
    engine = open_engine(unfinished)
    try:
        with engine.begin() as connection:
            work(connection)
    finally:
        engine.dispose()
    os.replace(unfinished, path)


def open_local(path: Path, fill: Fill) -> Database:
    if not create_if_missing(path, fill):
        update_if_old(path)
    return Database(path)


def open_postgres(url: str, fill: Fill) -> Database:
    """Creates or updates the tables in one transaction, so a failed start leaves nothing half done."""
    database = PostgresDatabase(url)
    with database.write() as connection:
        connection.execute(CreateSchema(SCHEMA, if_not_exists=True))
        is_new = not migrate.has_records_tables(connection, SCHEMA)
        migrate.upgrade(connection, SCHEMA)
        if is_new:
            fill(connection)
    return database
