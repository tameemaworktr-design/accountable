from datetime import UTC, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app import clock
from app.db import create_if_missing
from app.main import create_app

BASE_URL = "http://127.0.0.1"


class FakeClock:
    """Noon UTC on 22 December 2026, on a computer set to UTC, until a test says otherwise."""

    def __init__(self):
        self.time = datetime(2026, 12, 22, 12, 0, tzinfo=UTC)
        self.zone = UTC

    def set(self, *when: int, utc_offset: int = 0) -> None:
        self.zone = timezone(timedelta(hours=utc_offset))
        self.time = datetime(*when, tzinfo=UTC)


@pytest.fixture(autouse=True)
def fake_clock(monkeypatch):
    fake = FakeClock()
    monkeypatch.setattr(clock, "now", lambda: fake.time)
    monkeypatch.setattr(clock, "local_zone", lambda: fake.zone)
    return fake


class Api:
    """Short ways to add records and read them back through the real API."""

    def __init__(self, client: TestClient):
        self.client = client

    def add(self, kind: str, **fields) -> dict:
        answer = self.client.post(f"/api/{kind}", json={"name": "Test", **fields})
        assert answer.status_code == 201, answer.text
        return answer.json()

    def log(self, **fields) -> dict:
        answer = self.client.post("/api/activities", json={"type": "note", "description": "Spoke", **fields})
        assert answer.status_code == 201, answer.text
        return answer.json()

    def edit(self, kind: str, record: dict, **fields) -> dict:
        answer = self.client.patch(f"/api/{kind}/{record['id']}", json=fields)
        assert answer.status_code == 200, answer.text
        return answer.json()

    def move(self, deal: dict, stage: str, before: dict | None = None) -> dict:
        body = {"stage": stage, "before_deal_id": before and before["id"]}
        answer = self.client.post(f"/api/deals/{deal['id']}/move", json=body)
        assert answer.status_code == 200, answer.text
        return answer.json()

    def delete(self, kind: str, record: dict) -> None:
        assert self.client.delete(f"/api/{kind}/{record['id']}").status_code == 204

    def get(self, path: str):
        answer = self.client.get(f"/api/{path}")
        assert answer.status_code == 200, answer.text
        return answer.json()

    def open(self, kind: str, record: dict) -> dict:
        return self.get(f"{kind}/{record['id']}")

    def column(self, stage: str) -> list[str]:
        """Names in a column from the top, checking its positions have no gaps."""
        deals = [deal for deal in self.get("deals") if deal["stage"] == stage]
        assert [deal["position"] for deal in deals] == list(range(len(deals)))
        return [deal["name"] for deal in deals]


@pytest.fixture
def client(tmp_path):
    """The app on a database with no records."""
    path = tmp_path / "test.db"
    create_if_missing(path, lambda connection: None)
    with TestClient(create_app(path), base_url=BASE_URL) as test_client:
        yield test_client


@pytest.fixture
def api(client):
    return Api(client)


def errors(answer) -> dict:
    assert answer.status_code == 422, answer.text
    return answer.json()["errors"]
