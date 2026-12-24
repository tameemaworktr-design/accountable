"""The people who add and change records, as Supabase last described them."""

from sqlalchemy import Connection, Table, insert, select, update

from app.caller import Person
from app.tables import people


def remember(connection: Connection, person: Person) -> None:
    """Saves someone the first time they change something, and again if their name or email changes."""
    details = {"name": person.name, "email": person.email}
    known = connection.execute(select(people).where(people.c.id == person.id)).one_or_none()
    if known is None:
        connection.execute(insert(people).values(id=person.id, **details))
    elif (known.name, known.email) != (person.name, person.email):
        connection.execute(update(people).where(people.c.id == person.id).values(details))


def author_names(table: Table) -> list:
    """The names of who added a record and who last changed it, as columns to select with it."""
    return [
        select(people.c.name).where(people.c.id == author).scalar_subquery().label(label)
        for author, label in ((table.c.added_by_id, "added_by"), (table.c.changed_by_id, "changed_by"))
    ]
