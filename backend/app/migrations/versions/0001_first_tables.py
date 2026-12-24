"""The tables as they were before sign-in. A copy, so later changes to app/tables.py don't alter it."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None

metadata = sa.MetaData()


def _link(name: str, target: str) -> sa.Column:
    return sa.Column(name, sa.ForeignKey(target, ondelete="SET NULL"), index=True)


sa.Table(
    "organizations",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String, nullable=False),
    sa.Column("website", sa.String),
    sa.Column("industry", sa.String),
    sa.Column("notes", sa.Text),
    sa.Column("created_at", sa.DateTime, nullable=False),
    sqlite_autoincrement=True,
)

contacts = sa.Table(
    "contacts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String, nullable=False),
    sa.Column("email", sa.String),
    sa.Column("phone", sa.String),
    sa.Column("job_title", sa.String),
    _link("organization_id", "organizations.id"),
    sa.Column("status", sa.String, nullable=False),
    sa.Column("created_at", sa.DateTime, nullable=False),
    sqlite_autoincrement=True,
)
contacts.append_constraint(
    sa.CheckConstraint(contacts.c.status.in_(("lead", "qualified", "customer")), name="known_status")
)

deals = sa.Table(
    "deals",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String, nullable=False),
    _link("organization_id", "organizations.id"),
    _link("contact_id", "contacts.id"),
    sa.Column("stage", sa.String, nullable=False),
    sa.Column("value", sa.Integer),
    sa.Column("probability", sa.Integer, nullable=False),
    sa.Column("close_date", sa.Date),
    sa.Column("lost_from_stage", sa.String),
    sa.Column("position", sa.Integer, nullable=False),
    sa.Column("created_at", sa.DateTime, nullable=False),
    sqlite_autoincrement=True,
)
STAGES = ("New", "Qualified", "Proposal", "Negotiation", "Won", "Lost")
deals.append_constraint(sa.CheckConstraint(deals.c.stage.in_(STAGES), name="known_stage"))
deals.append_constraint(sa.CheckConstraint(deals.c.probability.between(0, 100), name="probability_range"))

activities = sa.Table(
    "activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("type", sa.String, nullable=False),
    _link("contact_id", "contacts.id"),
    _link("deal_id", "deals.id"),
    sa.Column("deleted_deal_name", sa.String),
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("happened_at", sa.DateTime, nullable=False, index=True),
    sa.Column("follow_up_date", sa.Date),
    sa.Column("done", sa.Boolean, nullable=False),
    sa.Column("created_at", sa.DateTime, nullable=False),
    sqlite_autoincrement=True,
)
TYPES = ("note", "call", "email", "stage_change")
activities.append_constraint(sa.CheckConstraint(activities.c.type.in_(TYPES), name="known_type"))


def upgrade() -> None:
    metadata.create_all(op.get_bind(), checkfirst=False)
