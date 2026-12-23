from datetime import UTC, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    TypeDecorator,
)

from app.stages import STAGES

CONTACT_STATUSES = ("lead", "qualified", "customer")
LOGGED_TYPES = ("note", "call", "email")
STAGE_CHANGE = "stage_change"


class UTCDateTime(TypeDecorator):
    """SQLite has no time zones, so times go in as UTC and come out marked as UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        return None if value is None else value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect):
        return None if value is None else value.replace(tzinfo=UTC)


def link(name: str, target: str) -> Column:
    return Column(name, ForeignKey(target, ondelete="SET NULL"), index=True)


metadata = MetaData()

# sqlite_autoincrement stops an id being used again after a delete, so an old address
# never opens a different record.
organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", UTCDateTime, nullable=False),
    sqlite_autoincrement=True,
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    link("organization_id", "organizations.id"),
    Column("status", String, nullable=False),
    Column("created_at", UTCDateTime, nullable=False),
    sqlite_autoincrement=True,
)
contacts.append_constraint(CheckConstraint(contacts.c.status.in_(CONTACT_STATUSES), name="known_status"))

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    link("organization_id", "organizations.id"),
    link("contact_id", "contacts.id"),
    Column("stage", String, nullable=False),
    Column("value", Integer),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("lost_from_stage", String),
    Column("position", Integer, nullable=False),
    Column("created_at", UTCDateTime, nullable=False),
    sqlite_autoincrement=True,
)
deals.append_constraint(CheckConstraint(deals.c.stage.in_(STAGES), name="known_stage"))
deals.append_constraint(CheckConstraint(deals.c.probability.between(0, 100), name="probability_range"))

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    link("contact_id", "contacts.id"),
    link("deal_id", "deals.id"),
    Column("deleted_deal_name", String),
    Column("description", Text, nullable=False),
    Column("happened_at", UTCDateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("created_at", UTCDateTime, nullable=False),
    sqlite_autoincrement=True,
)
activities.append_constraint(
    CheckConstraint(activities.c.type.in_((*LOGGED_TYPES, STAGE_CHANGE)), name="known_type")
)
