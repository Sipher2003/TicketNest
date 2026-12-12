import sqlite3
from contextlib import closing

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.database import get_connection
from app.security import create_access_token, hash_password, verify_password

router = APIRouter()


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class RegisterResponse(BaseModel):
    id: int
    name: str
    email: str


class LoginRequest(BaseModel):
    email: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str
    role: str


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_user(request: RegisterRequest) -> RegisterResponse:
    try:
        with closing(get_connection()) as connection:
            cursor = connection.execute(
                "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                (request.name, request.email, hash_password(request.password)),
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


@router.post("/login", response_model=LoginResponse)
def login_user(request: LoginRequest) -> LoginResponse:
    with closing(get_connection()) as connection:
        user = connection.execute(
            "SELECT id, password_hash, role FROM users WHERE email = ?",
            (request.email,),
        ).fetchone()

    if user is None or not verify_password(request.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return LoginResponse(
        access_token=create_access_token(str(user["id"])),
        token_type="bearer",
        role=user["role"],
    )
