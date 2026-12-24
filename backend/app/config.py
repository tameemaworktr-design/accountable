"""The settings, which come from environment variables, and the checks on them.

`npm start` and Render set the real ones. `npm run dev` and the tests use a local database and a
stand-in for Supabase's sign-in. Nothing here reads .env.
"""

import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
THIS_COMPUTER = "127.0.0.1"
EVERY_ADDRESS = "0.0.0.0"


class SettingsError(Exception):
    """The settings are missing or don't belong together, so the app must not start."""


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    """None means the local SQLite file."""
    database_url: str | None


def _is_stand_in(url: str) -> bool:
    parts = urlsplit(url)
    return parts.scheme == "http" and parts.hostname == THIS_COMPUTER


def load() -> Settings:
    supabase_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    database_url = os.environ.get("DATABASE_URL", "").strip() or None
    if not supabase_url:
        raise SettingsError("SUPABASE_URL isn't set, so nobody could sign in.")
    if _is_stand_in(supabase_url):
        if database_url:
            raise SettingsError("DATABASE_URL is set, but sign-in is the stand-in for tests. Use both or neither.")
    elif urlsplit(supabase_url).scheme != "https":
        raise SettingsError("SUPABASE_URL has to start with https://.")
    elif not database_url:
        raise SettingsError("DATABASE_URL isn't set, so the team's records would have nowhere safe to go.")
    if database_url and urlsplit(database_url).scheme not in ("postgres", "postgresql"):
        raise SettingsError("DATABASE_URL has to start with postgresql://.")
    return Settings(supabase_url, database_url)


def local_database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or ROOT / "data" / "accountable.db").resolve()


def website_folder() -> Path:
    """Where the built frontend is. The tests build their own copy elsewhere."""
    return Path(os.environ.get("ACCOUNTABLE_WEBSITE") or ROOT / "frontend" / "dist").resolve()


def port() -> int:
    return int(os.environ.get("PORT") or os.environ.get("ACCOUNTABLE_BACKEND_PORT") or 8000)


def public_host() -> str | None:
    """The app's onrender.com name, which Render sets. None when it runs on someone's own computer."""
    return os.environ.get("RENDER_EXTERNAL_HOSTNAME") or None


def listen_on() -> str:
    return EVERY_ADDRESS if public_host() else THIS_COMPUTER


def allowed_hosts() -> list[str]:
    host = public_host()
    return [THIS_COMPUTER, "localhost", *([host] if host else [])]
