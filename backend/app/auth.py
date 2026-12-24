"""Checks the token Supabase gives someone who signs in, and says who they are."""

import jwt
from jwt import PyJWKClient, PyJWKClientConnectionError, PyJWTError

from app.caller import Person
from app.errors import NotSignedIn, SignInUnavailable

AUDIENCE = "authenticated"
# Never taken from the token itself, which could name a weaker one
ALGORITHMS = ["ES256"]
KEYS_TIMEOUT_SECONDS = 10
LONGEST_NAME = 200


def _name(claims: dict) -> str | None:
    details = claims.get("user_metadata") or {}
    for value in (details.get("name"), details.get("full_name"), claims.get("email")):
        if isinstance(value, str) and value.strip():
            return value.strip()[:LONGEST_NAME]
    return None


class TokenChecker:
    def __init__(self, supabase_url: str, keys: PyJWKClient | None = None):
        self.issuer = f"{supabase_url}/auth/v1"
        # Keeps the public keys, and fetches them again when a token names one it hasn't seen
        self._keys = keys or PyJWKClient(f"{self.issuer}/.well-known/jwks.json", timeout=KEYS_TIMEOUT_SECONDS)

    def person(self, token: str) -> Person:
        try:
            claims = jwt.decode(
                token,
                self._keys.get_signing_key_from_jwt(token),
                algorithms=ALGORITHMS,
                audience=AUDIENCE,
                issuer=self.issuer,
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
        except PyJWKClientConnectionError:
            raise SignInUnavailable from None
        except PyJWTError:
            raise NotSignedIn from None
        name = _name(claims)
        if name is None:
            raise NotSignedIn
        return Person(claims["sub"], name, claims.get("email"))
