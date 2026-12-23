"""Every figure on the dashboard, using the formulas in docs/spec.md."""

from datetime import date

from sqlalchemy import Connection, select

from app import clock
from app.services.activities import activity_query
from app.stages import FUNNEL_STAGES, LOST, NEW, OPEN_STAGES, WON, expected_revenue, is_open
from app.tables import activities, deals

MONTHS_SHOWN = 12
RECENT_SHOWN = 10


def totals(rows) -> dict:
    rows = list(rows)
    return {
        "count": len(rows),
        "value": sum(row.value or 0 for row in rows),
        "expected_revenue": sum(expected_revenue(row.value, row.probability) for row in rows),
    }


def months_to(today: date) -> list[str]:
    """The last 12 months as "2026-12", oldest first, ending with this one."""
    last = today.year * 12 + today.month - 1
    return [f"{i // 12:04d}-{i % 12 + 1:02d}" for i in range(last - MONTHS_SHOWN + 1, last + 1)]


def won_by_month(rows, today: date) -> list[dict]:
    months = {month: {"month": month, "count": 0, "value": 0} for month in months_to(today)}
    for row in rows:
        month = months.get(f"{row.close_date:%Y-%m}") if row.stage == WON else None
        if month:
            month["count"] += 1
            month["value"] += row.value or 0
    return list(months.values())


def funnel(rows) -> list[dict]:
    """A lost deal counts up to the stage it was lost from, and at New if that isn't known."""
    values = [0] * len(FUNNEL_STAGES)
    for row in rows:
        reached = (row.lost_from_stage or NEW) if row.stage == LOST else row.stage
        for step in range(FUNNEL_STAGES.index(reached) + 1):
            values[step] += row.value or 0
    first = values[0]
    return [
        {"stage": stage, "value": value, "percent": (200 * value + first) // (2 * first) if first else 0}
        for stage, value in zip(FUNNEL_STAGES, values)
    ]


def due(follow_up_date: date, today: date) -> str:
    if follow_up_date == today:
        return "today"
    return "overdue" if follow_up_date < today else "upcoming"


def figures(connection: Connection) -> dict:
    today = clock.today()
    rows = connection.execute(select(deals)).all()
    waiting = (
        activity_query()
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(None)
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    return {
        "today": today,
        "open_deals": totals(row for row in rows if is_open(row.stage)),
        "stages": [
            {"stage": stage, **totals(row for row in rows if row.stage == stage)} for stage in OPEN_STAGES
        ],
        "months": won_by_month(rows, today),
        "funnel": funnel(rows),
        "follow_ups": [
            {**row._mapping, "due": due(row.follow_up_date, today)} for row in connection.execute(waiting)
        ],
        "recent_activity": connection.execute(activity_query().limit(RECENT_SHOWN)).all(),
    }
