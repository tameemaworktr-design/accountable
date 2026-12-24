"""Who added each record and who last changed it.

This only adds columns. Rebuilding a table on SQLite would drop the old one, and the foreign keys
would then clear every link to it.
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"

RECORDS = ("organizations", "contacts", "deals", "activities")
AUTHORS = ("added_by_id", "changed_by_id")
BEFORE_SIGN_IN = {"id": "before-sign-in", "name": "Before sign-in"}


def upgrade() -> None:
    schema = op.get_context().version_table_schema
    people = op.create_table(
        "people",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("email", sa.String),
        schema=schema,
    )
    op.bulk_insert(people, [BEFORE_SIGN_IN])
    target = f"{schema}.people.id" if schema else "people.id"
    for name in RECORDS:
        for author in AUTHORS:
            op.add_column(
                name, sa.Column(author, sa.String, sa.ForeignKey(target)), schema=schema, inline_references=True
            )
        table = sa.table(name, *(sa.column(author) for author in AUTHORS), schema=schema)
        op.execute(sa.update(table).values(dict.fromkeys(AUTHORS, BEFORE_SIGN_IN["id"])))
