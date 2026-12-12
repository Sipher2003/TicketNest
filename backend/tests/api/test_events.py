import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_list_events_requires_authentication():
    response = client.get("/api/events")

    assert response.status_code == 401


def test_seeded_admin_can_create_event(monkeypatch):
    admin_email = "admin@example.com"
    admin_password = "AdminPass123!"
    monkeypatch.setenv("TICKETNEST_ADMIN_EMAIL", admin_email)
    monkeypatch.setenv("TICKETNEST_ADMIN_PASSWORD", admin_password)

    backend_dir = Path(__file__).resolve().parents[2]
    seed_result = subprocess.run(
        [sys.executable, "-m", "app.bootstrap_admin"],
        cwd=backend_dir,
        capture_output=True,
        text=True,
    )
    assert seed_result.returncode == 0, seed_result.stderr

    login = client.post(
        "/api/auth/login",
        json={"email": admin_email, "password": admin_password},
    )
    assert login.status_code == 200

    response = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
        json={
            "event_code": "CONCERT-001",
            "name": "Summer Concert",
            "venue": "City Arena",
            "category": "concert",
            "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 75.0,
            "seats_available": 500,
        },
    )

    assert response.status_code == 201
    assert response.json()["event_code"] == "CONCERT-001"


def test_regular_user_cannot_create_event():
    registration = client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "SecurePass123!",
        },
    )
    assert registration.status_code == 201

    login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "SecurePass123!"},
    )
    assert login.status_code == 200

    response = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
        json={
            "event_code": "USER-EVENT-001",
            "name": "Unauthorized Event",
            "venue": "City Arena",
            "category": "concert",
            "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 50.0,
            "seats_available": 100,
        },
    )

    assert response.status_code == 403
