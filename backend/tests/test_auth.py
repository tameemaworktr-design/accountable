import time

import jwt
import pytest
from fastapi.openapi.utils import get_openapi

from app.auth import TokenChecker
from app.errors import NotSignedIn
from conftest import ALEX, KEY, SAM, SUPABASE_URL, PublishedKeys, SigningKey, start, token_for

PASSED_OFF = SigningKey("first")


def ask(client, token: str | None, path: str = "/api/deals"):
    client.headers.pop("Authorization", None)
    return client.get(path, headers={"Authorization": f"Bearer {token}"} if token else {})


def test_every_route_but_health_refuses_without_a_token(client):
    del client.headers["Authorization"]
    paths = get_openapi(title="", version="", routes=client.app.routes)["paths"]
    routes = [(method, path) for path, methods in paths.items() for method in methods]
    assert len(routes) >= 24
    for method, path in routes:
        answer = client.request(method, path.replace("{record_id}", "1"))
        if path == "/api/health":
            assert (answer.status_code, answer.json()) == (200, {"status": "ok"})
        else:
            assert (answer.status_code, answer.json()) == (401, {"message": "Sign in to continue."}), path


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
def test_the_list_of_routes_is_not_published(client, path):
    assert client.get(path).status_code == 404


@pytest.mark.parametrize(
    "token",
    [
        pytest.param(token_for(ALEX, exp=int(time.time()) - 60), id="expired"),
        pytest.param(token_for(ALEX, exp=None), id="never expires"),
        pytest.param(token_for(ALEX, key=PASSED_OFF), id="signed by another key"),
        pytest.param(token_for(ALEX, iss="https://other.supabase.co/auth/v1"), id="another project"),
        pytest.param(token_for(ALEX, aud="anon"), id="another audience"),
        pytest.param(token_for(ALEX, sub=None), id="nobody"),
        pytest.param(token_for(SAM, email=None), id="no name or email"),
        pytest.param(jwt.encode({"sub": ALEX.id}, "", algorithm="none", headers={"kid": "first"}), id="unsigned"),
        pytest.param(
            jwt.encode({"sub": ALEX.id}, "x" * 32, algorithm="HS256", headers={"kid": "first"}), id="weaker signature"
        ),
        pytest.param("nonsense", id="not a token"),
    ],
)
def test_a_token_that_cannot_be_trusted_is_refused(client, token):
    assert ask(client, token).status_code == 401


def test_a_good_token_is_accepted(client):
    assert ask(client, token_for(ALEX)).status_code == 200


def test_new_signing_keys_are_picked_up(empty_database):
    keys, later = PublishedKeys(KEY), SigningKey("second")
    with start(empty_database, keys=keys) as client:
        assert ask(client, token_for(ALEX)).status_code == 200
        keys.keys = [later]
        assert ask(client, token_for(ALEX, key=later)).status_code == 200


def test_when_the_keys_cannot_be_fetched_nobody_is_signed_out(empty_database):
    class Unreachable(PublishedKeys):
        def fetch_data(self):
            raise jwt.PyJWKClientConnectionError("No connection")

    with start(empty_database, keys=Unreachable()) as client:
        answer = ask(client, token_for(ALEX))
    assert answer.status_code == 503
    assert "Try again" in answer.json()["message"]


@pytest.mark.parametrize(
    ("details", "name"),
    [
        ({"name": "Alex Rivera", "full_name": "Other"}, "Alex Rivera"),
        ({"full_name": " Alex R "}, "Alex R"),
        ({"name": "  "}, "alex@example.com"),
        ({"name": 7}, "alex@example.com"),
        ({}, "alex@example.com"),
        ({"name": "x" * 300}, "x" * 200),
    ],
)
def test_a_person_goes_by_their_name_or_their_email(details, name):
    checker = TokenChecker(SUPABASE_URL, PublishedKeys(KEY))
    assert checker.person(token_for(ALEX, user_metadata=details)).name == name


def test_the_person_comes_from_the_token():
    checker = TokenChecker(SUPABASE_URL, PublishedKeys(KEY))
    assert checker.person(token_for(SAM)) == SAM
    with pytest.raises(NotSignedIn):
        checker.person("")
