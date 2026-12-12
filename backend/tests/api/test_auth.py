from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_register_creates_user_without_exposing_password():
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "SecurePass123!",
        },
    )

    assert response.status_code == 201
    assert response.json()["email"] == "ada@example.com"
    assert "password" not in response.json()


def test_login_returns_access_token_for_registered_user():
    registration = client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "SecurePass123!",
        },
    )
    assert registration.status_code == 201

    response = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "SecurePass123!"},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]
    assert response.json()["token_type"] == "bearer"
    assert response.json()["role"] == "user"
