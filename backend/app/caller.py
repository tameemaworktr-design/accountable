"""Who is asking, and what day it is where they are."""

from dataclasses import dataclass
from datetime import UTC, date, tzinfo
from zoneinfo import ZoneInfo

from app import clock


@dataclass(frozen=True)
class Person:
    id: str
    """Their name, or their email if they have no name."""
    name: str
    email: str | None


@dataclass(frozen=True)
class Caller:
    person: Person
    zone: tzinfo

    def today(self) -> date:
        return clock.today_in(self.zone)


def zone_named(name: str | None) -> tzinfo:
    """UTC when the browser sends no time zone, or one this computer doesn't know."""
    try:
        return ZoneInfo(name) if name else UTC
    except (LookupError, ValueError, OSError):
        return UTC
