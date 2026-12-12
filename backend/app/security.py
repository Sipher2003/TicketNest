import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt

PASSWORD_HASH_ITERATIONS = 310_000
ACCESS_TOKEN_LIFETIME = timedelta(minutes=30)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_HASH_ITERATIONS
    )
    return f"{salt.hex()}:{password_hash.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, expected_hash_hex = stored_hash.split(":", maxsplit=1)
        salt = bytes.fromhex(salt_hex)
        expected_hash = bytes.fromhex(expected_hash_hex)
    except ValueError:
        return False

    actual_hash = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_HASH_ITERATIONS
    )
    return hmac.compare_digest(actual_hash, expected_hash)


def create_access_token(subject: str) -> str:
    issued_at = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": subject,
            "iat": issued_at,
            "exp": issued_at + ACCESS_TOKEN_LIFETIME,
        },
        get_jwt_secret_key(),
        algorithm="HS256",
    )


def decode_access_token(token: str) -> dict:
    return jwt.decode(
        token,
        get_jwt_secret_key(),
        algorithms=["HS256"],
    )


def get_jwt_secret_key() -> str:
    secret_key = os.environ.get("JWT_SECRET_KEY")
    if not secret_key:
        raise RuntimeError("JWT_SECRET_KEY must be configured to use access tokens.")
    return secret_key
