"""Errors the API turns into answers the screens can show."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class FieldError(Exception):
    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


class NotFound(Exception):
    def __init__(self, kind: str):
        super().__init__(f"This {kind} no longer exists.")


class NotSignedIn(Exception):
    """There is no token, or it can't be trusted."""


class SignInUnavailable(Exception):
    """The token can't be checked just now, which says nothing about the person."""


# Checks in schemas.py that carry their own wording use this type
OWN_WORDING = "accountable"

MESSAGES = {
    "name": "Enter a name.",
    "description": "Enter a description.",
    "value": "Enter whole dollars, from 0 to 1,000,000,000.",
    "probability": "Enter a whole number from 0 to 100.",
    "close_date": "Enter a valid date.",
    "follow_up_date": "Enter a valid date.",
    "happened_at": "Enter a valid date and time.",
    "status": "Choose lead, qualified or customer.",
    "stage": "Choose a stage.",
    "type": "Choose note, call or email.",
}


def _message(error: dict) -> str:
    if error["type"] == OWN_WORDING:
        return error["msg"]
    if error["type"] == "extra_forbidden":
        return "This can't be set."
    if error["type"] == "string_too_long":
        return f"Use {error['ctx']['max_length']:,} characters or fewer."
    return MESSAGES.get(str(error["loc"][-1]), "Check this value.")


def _invalid(errors: dict[str, str]) -> JSONResponse:
    return JSONResponse({"message": "Some fields need another look.", "errors": errors}, 422)


def add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    def invalid_input(_request: Request, error: RequestValidationError):
        return _invalid({str(item["loc"][-1]): _message(item) for item in error.errors()})

    @app.exception_handler(FieldError)
    def broken_rule(_request: Request, error: FieldError):
        return _invalid({error.field: error.message})

    @app.exception_handler(NotFound)
    def missing(_request: Request, error: NotFound):
        return JSONResponse({"message": str(error)}, 404)

    @app.exception_handler(NotSignedIn)
    def not_signed_in(_request: Request, _error: NotSignedIn):
        return JSONResponse({"message": "Sign in to continue."}, 401, {"WWW-Authenticate": "Bearer"})

    @app.exception_handler(SignInUnavailable)
    def sign_in_unavailable(_request: Request, _error: SignInUnavailable):
        return JSONResponse({"message": "Couldn't check who is signed in. Try again in a moment."}, 503)
