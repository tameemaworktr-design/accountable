from typing import Annotated

from fastapi import Depends, Header, Path, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.caller import Caller, zone_named
from app.db import Database
from app.errors import NotSignedIn


def _database(request: Request) -> Database:
    return request.app.state.db


def signed_in(
    request: Request,
    token: Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))],
    x_time_zone: Annotated[str | None, Header()] = None,
) -> Caller:
    if token is None:
        raise NotSignedIn
    return Caller(request.app.state.checker.person(token.credentials), zone_named(x_time_zone))


Db = Annotated[Database, Depends(_database)]
SignedIn = Annotated[Caller, Depends(signed_in)]
RecordId = Annotated[int, Path(ge=1, le=2**63 - 1)]
