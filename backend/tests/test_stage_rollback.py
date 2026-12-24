"""STG-6: everything a change does is saved together, or not at all."""

from datetime import UTC

import pytest

from app.caller import Caller
from app.db import Database
from app.services import deals as service
from conftest import ALEX

CALLER = Caller(ALEX, UTC)


@pytest.fixture
def board(api):
    contact = api.add("contacts", name="Priya")
    first = api.add("deals", name="First", stage="Won")
    deal = api.add("deals", name="Deal", stage="Proposal", contact_id=contact["id"], close_date="2027-01-01")
    return {"contact": contact, "first": first, "deal": deal}


def snapshot(api):
    return [api.get(path) for path in ("contacts", "deals", "activities?deal_id=2", "dashboard")]


CHANGES = {
    "edit": lambda connection: service.edit_deal(connection, CALLER, 2, {"stage": "Won", "name": "Changed"}),
    "move": lambda connection: service.move_deal(connection, CALLER, 2, "Won", 1),
    "add": lambda connection: service.add_deal(connection, CALLER, {"name": "New", "stage": "Won", "contact_id": 1}),
}


@pytest.mark.parametrize("change", CHANGES)
def test_an_error_at_the_last_step_undoes_everything(api, client, board, change, monkeypatch):
    before = snapshot(api)
    finish = service._after_stage_change

    def fail_afterwards(*arguments):
        finish(*arguments)
        raise RuntimeError("Something went wrong partway through")

    monkeypatch.setattr(service, "_after_stage_change", fail_afterwards)
    database: Database = client.app.state.db
    with pytest.raises(RuntimeError), database.write() as connection:
        CHANGES[change](connection)
    assert snapshot(api) == before

    monkeypatch.undo()


def test_a_refused_move_changes_nothing(api, client, board):
    before = snapshot(api)
    answer = client.post("/api/deals/2/move", json={"stage": "Won", "before_deal_id": 99})
    assert answer.status_code == 422
    assert snapshot(api) == before
