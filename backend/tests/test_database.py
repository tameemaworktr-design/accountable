import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert
from sqlalchemy.exc import IntegrityError

from app import clock, seed
from app.db import Database, create_if_missing
from app.main import create_app
from app.tables import contacts
from conftest import BASE_URL

KINDS = ("organizations", "contacts", "deals")


def start(path):
    return TestClient(create_app(path), base_url=BASE_URL)


def test_new_database_gets_sample_data(tmp_path):
    with start(tmp_path / "folder" / "new.db") as client:
        assert [len(client.get(f"/api/{kind}").json()) for kind in KINDS] == [25, 60, 60]


def test_changes_survive_a_restart(tmp_path):
    path = tmp_path / "kept.db"
    with start(path) as client:
        client.post("/api/organizations", json={"name": "Added before the restart"})
    with start(path) as client:
        assert client.get("/api/organizations").json()[-1]["name"] == "Added before the restart"


def test_emptied_database_stays_empty_after_a_restart(tmp_path):
    path = tmp_path / "emptied.db"
    with start(path) as client:
        for kind in KINDS:
            for record in client.get(f"/api/{kind}").json():
                assert client.delete(f"/api/{kind}/{record['id']}").status_code == 204
    with start(path) as client:
        assert [client.get(f"/api/{kind}").json() for kind in KINDS] == [[], [], []]
        assert client.get("/api/dashboard").json()["recent_activity"] == []


def test_interrupted_first_start_leaves_no_half_filled_database(tmp_path):
    path = tmp_path / "interrupted.db"

    def fail_partway(connection):
        seed.fill(connection)
        raise KeyboardInterrupt

    with pytest.raises(KeyboardInterrupt):
        create_if_missing(path, fail_partway)
    assert not path.exists()
    with start(path) as client:
        assert len(client.get("/api/deals").json()) == 60
    assert [file.name for file in tmp_path.iterdir()] == ["interrupted.db"]


def test_foreign_keys_are_on_for_every_connection(tmp_path):
    path = tmp_path / "keys.db"
    create_if_missing(path, seed.fill)
    database = Database(path)
    row = {"name": "Nobody", "status": "lead", "organization_id": 9999, "created_at": clock.now()}
    for _ in range(2):
        with pytest.raises(IntegrityError), database.write() as connection:
            connection.execute(insert(contacts).values(row))
        database.engine.dispose()
    database.close()


def test_only_answers_to_this_computer(client):
    assert client.get("/api/deals", headers={"Host": "attacker.example"}).status_code == 400
