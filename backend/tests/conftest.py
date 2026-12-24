import json
import shutil
import time
from datetime import UTC, datetime, timedelta, timezone
from functools import partial

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from app import clock, seed
from app.auth import TokenChecker
from app.caller import Person
from app.db import create_if_missing, open_local
from app.main import create_app

BASE_URL = "http://127.0.0.1"
SUPABASE_URL = "http://127.0.0.1:9"
ALEX = Person("11111111-1111-4111-8111-111111111111", "Alex Rivera", "alex@example.com")
SAM = Person("22222222-2222-4222-8222-222222222222", "sam@example.com", "sam@example.com")


@pytest.fixture(autouse=True)
def no_real_settings(monkeypatch):
    """Whatever is set on this computer, no test can reach the real database or sign-in."""
    for name in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "PORT", "RENDER_EXTERNAL_HOSTNAME"):
        monkeypatch.delenv(name, raising=False)


class SigningKey:
    def __init__(self, name: str):
        self.name = name
        self.private = ec.generate_private_key(ec.SECP256R1())
        public = json.loads(ECAlgorithm.to_jwk(self.private.public_key()))
        self.published = {**public, "kid": name, "alg": "ES256", "use": "sig"}


class PublishedKeys(jwt.PyJWKClient):
    """Supabase's list of public keys, without the network."""

    def __init__(self, *keys: SigningKey):
        super().__init__(f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json")
        self.keys = list(keys)

    def fetch_data(self):
        return {"keys": [key.published for key in self.keys]}


KEY = SigningKey("first")


def token_for(person: Person, key: SigningKey = KEY, **changes) -> str:
    """A token like Supabase's. A claim changed to None is left out."""
    claims = {
        "iss": f"{SUPABASE_URL}/auth/v1",
        "aud": "authenticated",
        "sub": person.id,
        "email": person.email,
        "user_metadata": {} if person.name == person.email else {"name": person.name},
        "exp": int(time.time()) + 3600,
        **changes,
    }
    claims = {name: value for name, value in claims.items() if value is not None}
    return jwt.encode(claims, key.private, algorithm="ES256", headers={"kid": key.name})


def sign_in(client: TestClient, person: Person = ALEX, zone: str = "UTC", **changes) -> TestClient:
    client.headers.update({"Authorization": f"Bearer {token_for(person, **changes)}", "X-Time-Zone": zone})
    return client


def start(path, fill=seed.fill, keys: PublishedKeys | None = None, website=None) -> TestClient:
    """The app on a database file, with Alex signed in."""
    checker = TokenChecker(SUPABASE_URL, keys or PublishedKeys(KEY))
    return sign_in(TestClient(create_app(partial(open_local, path, fill), checker, website), base_url=BASE_URL))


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


@pytest.fixture(scope="session")
def empty_database(tmp_path_factory):
    """Built once, because running every migration for every test would slow them all down."""
    path = tmp_path_factory.mktemp("empty") / "empty.db"
    create_if_missing(path, lambda connection: None)
    return path


@pytest.fixture
def client(tmp_path, empty_database):
    """The app on a database with no records."""
    path = shutil.copyfile(empty_database, tmp_path / "test.db")
    with start(path) as test_client:
        yield test_client


@pytest.fixture
def api(client):
    return Api(client)


def errors(answer) -> dict:
    assert answer.status_code == 422, answer.text
    return answer.json()["errors"]
