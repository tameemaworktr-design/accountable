from fastapi import APIRouter

from app import schemas
from app.routes.shared import Db
from app.services import dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=schemas.Dashboard)
def show(db: Db):
    with db.read() as connection:
        return dashboard.figures(connection)
