import hashlib
import secrets
import sqlite3
from contextlib import closing

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.database import get_connection

router = APIRouter()


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class RegisterResponse(BaseModel):
    id: int
    name: str
    email: str


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_user(request: RegisterRequest) -> RegisterResponse:
    salt = secrets.token_bytes(16)
    password_hash = hashlib.pbkdf2_hmac(
        "sha256", request.password.encode("utf-8"), salt, 310_000
    )
    stored_hash = f"{salt.hex()}:{password_hash.hex()}"

    try:
        with closing(get_connection()) as connection:
            cursor = connection.execute(
                "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                (request.name, request.email, stored_hash),
            )
            connection.commit()
            return RegisterResponse(
                id=cursor.lastrowid,
                name=request.name,
                email=request.email,
            )
    except sqlite3.IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from error
