"""The database file: connections, transactions and creating it on the first start."""

import os
import sqlite3
import threading
from collections.abc import Callable, Generator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import URL, Connection, Engine, create_engine, event

from app.tables import metadata

BUSY_TIMEOUT_SECONDS = 30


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


class Database:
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
            yield connection

    def close(self) -> None:
        self.engine.dispose()


def create_if_missing(path: Path, fill: Callable[[Connection], None]) -> bool:
    """Build a new database beside the real path, then rename it once it is complete.

    An interrupted first start leaves only the temporary file, which the next start replaces.
    """
    if path.exists():
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    unfinished = path.with_name(path.name + ".new.db")
    unfinished.unlink(missing_ok=True)
    engine = open_engine(unfinished)
    try:
        with engine.begin() as connection:
            metadata.create_all(connection)
            fill(connection)
    finally:
        engine.dispose()
    os.replace(unfinished, path)
    return True
