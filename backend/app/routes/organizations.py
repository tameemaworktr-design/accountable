from fastapi import APIRouter

from app import schemas
from app.routes.shared import Db, RecordId, SignedIn
from app.services import deletion, records
from app.tables import organizations

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("", response_model=list[schemas.Organization])
def list_all(db: Db):
    with db.read() as connection:
        return connection.execute(records.organization_query()).all()


@router.post("", response_model=schemas.Organization, status_code=201)
def add(db: Db, caller: SignedIn, body: schemas.NewOrganization):
    with db.write() as connection:
        added = records.add(connection, caller, organizations, body.model_dump())
        return records.open_organization(connection, added)


@router.get("/{record_id}", response_model=schemas.Organization)
def open_one(db: Db, record_id: RecordId):
    with db.read() as connection:
        return records.open_organization(connection, record_id)


@router.patch("/{record_id}", response_model=schemas.Organization)
def edit(db: Db, caller: SignedIn, record_id: RecordId, body: schemas.OrganizationEdit):
    with db.write() as connection:
        records.edit(connection, caller, organizations, record_id, body.sent())
        return records.open_organization(connection, record_id)


@router.get("/{record_id}/delete-impact", response_model=schemas.OrganizationDeleteImpact)
def delete_impact(db: Db, record_id: RecordId):
    with db.read() as connection:
        return deletion.organization_impact(connection, record_id)


@router.delete("/{record_id}", status_code=204)
def delete(db: Db, record_id: RecordId) -> None:
    with db.write() as connection:
        deletion.delete_organization(connection, record_id)
