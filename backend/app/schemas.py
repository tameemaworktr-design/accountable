"""Checks on input, and the shape of each answer.

In an edit, a field that isn't sent stays as it is, while a field sent as null is cleared.
"""

import re
from datetime import date, datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AwareDatetime, BaseModel, BeforeValidator, ConfigDict, Field, StringConstraints
from pydantic_core import PydanticCustomError

from app.errors import MESSAGES, OWN_WORDING

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["lead", "qualified", "customer"]
LoggedType = Literal["note", "call", "email"]


def _problem(message: str) -> PydanticCustomError:
    return PydanticCustomError(OWN_WORDING, "{message}", {"message": message})


def _blank_to_none(value: object) -> object:
    # Postgres can't store a NUL character
    return (value.replace("\0", "").strip() or None) if isinstance(value, str) else value


def _required(field: str):
    def check(value: object) -> object:
        value = _blank_to_none(value)
        if value is None:
            raise _problem(MESSAGES[field])
        return value

    return BeforeValidator(check)


def _check_email(value: object) -> object:
    value = _blank_to_none(value)
    if isinstance(value, str) and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
        raise _problem("Enter a full email address, such as name@example.com.")
    return value


def _check_website(value: object) -> object:
    """Adds https:// when it's missing, and refuses links that aren't web pages."""
    value = _blank_to_none(value)
    if not isinstance(value, str):
        return value
    problem = _problem("Enter a web address, such as www.example.com.")
    has_scheme = re.match(r"[a-z][a-z0-9+.-]*:(?!\d)", value, re.IGNORECASE)
    address = value if has_scheme else f"https://{value}"
    try:
        parts = urlsplit(address)
        usable = parts.scheme in ("http", "https") and "." in (parts.hostname or "")
    except ValueError:
        raise problem from None
    if not usable or re.search(r"[\s\\<>\"]", address):
        raise problem
    return address


def _text(limit: int):
    return StringConstraints(max_length=limit)


Name = Annotated[str, _text(200), _required("name")]
Description = Annotated[str, _text(5000), _required("description")]
ShortText = Annotated[Annotated[str, _text(200)] | None, BeforeValidator(_blank_to_none)]
LongText = Annotated[Annotated[str, _text(5000)] | None, BeforeValidator(_blank_to_none)]
Email = Annotated[Annotated[str, _text(200)] | None, BeforeValidator(_check_email)]
Website = Annotated[Annotated[str, _text(500)] | None, BeforeValidator(_check_website)]
Id = Annotated[int, Field(ge=1, le=2**63 - 1)]
Dollars = Annotated[int, Field(ge=0, le=1_000_000_000)]
Probability = Annotated[int, Field(ge=0, le=100)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")

    def sent(self) -> dict:
        return self.model_dump(exclude_unset=True)


class NewOrganization(Input):
    name: Name
    website: Website = None
    industry: ShortText = None
    notes: LongText = None


class OrganizationEdit(NewOrganization):
    name: Name = ""


class NewContact(Input):
    name: Name
    email: Email = None
    phone: ShortText = None
    job_title: ShortText = None
    organization_id: Id | None = None
    status: Status = "lead"


class ContactEdit(NewContact):
    name: Name = ""


class NewDeal(Input):
    name: Name
    organization_id: Id | None = None
    contact_id: Id | None = None
    stage: Stage = "New"
    value: Dollars | None = None
    probability: Probability | None = None
    close_date: date | None = None


class DealEdit(NewDeal):
    name: Name = ""


class DealMove(Input):
    stage: Stage
    before_deal_id: Id | None = None


class NewActivity(Input):
    type: LoggedType
    contact_id: Id | None = None
    deal_id: Id | None = None
    description: Description
    happened_at: AwareDatetime | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityEdit(Input):
    type: LoggedType = "note"
    description: Description = ""
    happened_at: AwareDatetime | None = None
    follow_up_date: date | None = None
    done: bool = False


class Authored(BaseModel):
    """The names of who added a record and who last changed it."""

    added_by: str | None
    changed_by: str | None


class Organization(Authored):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    contact_count: int
    deal_count: int
    open_deal_value: int


class Contact(Authored):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    created_at: datetime


class Deal(Authored):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value: int | None
    probability: int
    close_date: date | None
    position: int
    created_at: datetime
    expected_revenue: int
    late: bool


class Activity(Authored):
    id: int
    type: Literal["note", "call", "email", "stage_change"]
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    deleted_deal_name: str | None
    description: str
    happened_at: datetime
    follow_up_date: date | None
    done: bool


class OrganizationDeleteImpact(BaseModel):
    contacts: int
    deals: int


class ContactDeleteImpact(BaseModel):
    deals: int
    activities_kept: int
    activities_deleted: int


class DealDeleteImpact(BaseModel):
    activities_kept: int
    activities_deleted: int


class Totals(BaseModel):
    count: int
    value: int
    expected_revenue: int


class StageTotals(Totals):
    stage: Stage


class MonthWon(BaseModel):
    month: str
    count: int
    value: int


class FunnelStep(BaseModel):
    stage: Stage
    value: int
    percent: int


class FollowUp(Activity):
    due: Literal["overdue", "today", "upcoming"]


class Dashboard(BaseModel):
    today: date
    open_deals: Totals
    stages: list[StageTotals]
    months: list[MonthWon]
    funnel: list[FunnelStep]
    follow_ups: list[FollowUp]
    recent_activity: list[Activity]
