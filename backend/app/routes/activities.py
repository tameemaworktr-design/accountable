from fastapi import APIRouter

from app import schemas
from app.routes.shared import Db, RecordId, SignedIn
from app.services import activities

router = APIRouter(prefix="/activities", tags=["activities"])


@router.get("", response_model=list[schemas.Activity])
def timeline(db: Db, contact_id: schemas.Id | None = None, deal_id: schemas.Id | None = None):
    with db.read() as connection:
        return activities.timeline(connection, contact_id, deal_id)


@router.post("", response_model=schemas.Activity, status_code=201)
def log(db: Db, caller: SignedIn, body: schemas.NewActivity):
    with db.write() as connection:
        return activities.open_activity(connection, activities.log_activity(connection, caller, body.sent()))


@router.patch("/{record_id}", response_model=schemas.Activity)
def edit(db: Db, caller: SignedIn, record_id: RecordId, body: schemas.ActivityEdit):
    with db.write() as connection:
        activities.edit_activity(connection, caller, record_id, body.sent())
        return activities.open_activity(connection, record_id)


@router.delete("/{record_id}", status_code=204)
def delete(db: Db, record_id: RecordId) -> None:
    with db.write() as connection:
        activities.delete_activity(connection, record_id)
