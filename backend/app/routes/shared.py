from typing import Annotated

from fastapi import Depends, Path, Request

from app.db import Database


def _database(request: Request) -> Database:
    return request.app.state.db


Db = Annotated[Database, Depends(_database)]
RecordId = Annotated[int, Path(ge=1, le=2**63 - 1)]
