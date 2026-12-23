from fastapi import APIRouter

from app import schemas
from app.routes.shared import Db, RecordId
from app.services import deals, deletion

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=list[schemas.Deal])
def list_all(db: Db):
    with db.read() as connection:
        return deals.list_deals(connection)


@router.post("", response_model=schemas.Deal, status_code=201)
def add(db: Db, body: schemas.NewDeal):
    with db.write() as connection:
        return deals.open_deal(connection, deals.add_deal(connection, body.sent()))


@router.get("/{record_id}", response_model=schemas.Deal)
def open_one(db: Db, record_id: RecordId):
    with db.read() as connection:
        return deals.open_deal(connection, record_id)


@router.patch("/{record_id}", response_model=schemas.Deal)
def edit(db: Db, record_id: RecordId, body: schemas.DealEdit):
    with db.write() as connection:
        deals.edit_deal(connection, record_id, body.sent())
        return deals.open_deal(connection, record_id)


@router.post("/{record_id}/move", response_model=schemas.Deal)
def move(db: Db, record_id: RecordId, body: schemas.DealMove):
    with db.write() as connection:
        deals.move_deal(connection, record_id, body.stage, body.before_deal_id)
        return deals.open_deal(connection, record_id)


@router.get("/{record_id}/delete-impact", response_model=schemas.DealDeleteImpact)
def delete_impact(db: Db, record_id: RecordId):
    with db.read() as connection:
        return deletion.deal_impact(connection, record_id)


@router.delete("/{record_id}", status_code=204)
def delete(db: Db, record_id: RecordId) -> None:
    with db.write() as connection:
        deletion.delete_deal(connection, record_id)
