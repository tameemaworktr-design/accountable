"""Where the database lives and which port the backend uses. Tests override both."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOST = "127.0.0.1"


def database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or ROOT / "data" / "accountable.db").resolve()


def backend_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_BACKEND_PORT") or 8000)
