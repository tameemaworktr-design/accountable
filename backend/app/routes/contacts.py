from fastapi import APIRouter

from app import schemas
from app.routes.shared import Db, RecordId, SignedIn
from app.services import deletion, records

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[schemas.Contact])
def list_all(db: Db):
    with db.read() as connection:
        return connection.execute(records.contact_query()).all()


@router.post("", response_model=schemas.Contact, status_code=201)
def add(db: Db, caller: SignedIn, body: schemas.NewContact):
    with db.write() as connection:
        return records.open_contact(connection, records.save_contact(connection, caller, body.model_dump()))


@router.get("/{record_id}", response_model=schemas.Contact)
def open_one(db: Db, record_id: RecordId):
    with db.read() as connection:
        return records.open_contact(connection, record_id)


@router.patch("/{record_id}", response_model=schemas.Contact)
def edit(db: Db, caller: SignedIn, record_id: RecordId, body: schemas.ContactEdit):
    with db.write() as connection:
        records.save_contact(connection, caller, body.sent(), record_id)
        return records.open_contact(connection, record_id)


@router.get("/{record_id}/delete-impact", response_model=schemas.ContactDeleteImpact)
def delete_impact(db: Db, record_id: RecordId):
    with db.read() as connection:
        return deletion.contact_impact(connection, record_id)


@router.delete("/{record_id}", status_code=204)
def delete(db: Db, record_id: RecordId) -> None:
    with db.write() as connection:
        deletion.delete_contact(connection, record_id)
