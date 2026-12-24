"""Alembic runs this. migrate.py hands it an open connection, so it needs no settings of its own."""

from alembic import context

from app.tables import metadata

options = context.config.attributes
context.configure(
    connection=options["connection"],
    target_metadata=metadata,
    version_table_schema=options["schema"],
)
with context.begin_transaction():
    context.run_migrations()
