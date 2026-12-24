"""The one place that says what "now" and "today" are, so tests can replace them.

Times are stored in UTC. "Today" depends on where someone is, so the services take it from the
person asking (see caller.py). today() is this computer's own date, and only the sample data uses it.
Call these as clock.now() and clock.today(), so a replacement is always used.
"""

from datetime import UTC, date, datetime, time, tzinfo


def now() -> datetime:
    return datetime.now(UTC)


def local_zone() -> tzinfo | None:
    """None means the computer's own time zone."""
    return None


def today_in(zone: tzinfo | None) -> date:
    return now().astimezone(zone).date()


def today() -> date:
    return today_in(local_zone())


def local_to_utc(day: date, at: time) -> datetime:
    zone = local_zone()
    local = datetime.combine(day, at)
    if zone is not None:
        local = local.replace(tzinfo=zone)
    return local.astimezone(UTC)
