import os
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_user_can_book_tickets_and_seats_decrease(monkeypatch):
    admin_email = "admin@example.com"
    admin_password = "AdminPass123!"
    monkeypatch.setenv("TICKETNEST_ADMIN_EMAIL", admin_email)
    monkeypatch.setenv("TICKETNEST_ADMIN_PASSWORD", admin_password)
    seed_result = subprocess.run(
        [sys.executable, "-m", "app.bootstrap_admin"],
        cwd=Path(__file__).resolve().parents[2],
        env={
            **os.environ,
            "TICKETNEST_ADMIN_EMAIL": admin_email,
            "TICKETNEST_ADMIN_PASSWORD": admin_password,
        },
        capture_output=True,
        text=True,
    )
    assert seed_result.returncode == 0, seed_result.stderr

    admin_login = client.post(
        "/api/auth/login",
        json={"email": admin_email, "password": admin_password},
    )
    assert admin_login.status_code == 200
    admin_headers = {
        "Authorization": f"Bearer {admin_login.json()['access_token']}"
    }

    event_response = client.post(
        "/api/events",
        headers=admin_headers,
        json={
            "event_code": "BOOK-001",
            "name": "Booking Test Concert",
            "venue": "City Arena",
            "category": "concert",
            "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 75.0,
            "seats_available": 5,
        },
    )
    assert event_response.status_code == 201
    event_id = event_response.json()["id"]

    registration = client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "SecurePass123!",
        },
    )
    assert registration.status_code == 201
    user_login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "SecurePass123!"},
    )
    assert user_login.status_code == 200
    user_headers = {
        "Authorization": f"Bearer {user_login.json()['access_token']}"
    }

    booking_response = client.post(
        f"/api/events/{event_id}/book",
        headers=user_headers,
        json={"tickets": 2},
    )

    assert booking_response.status_code == 201
    booking = booking_response.json()
    assert booking["event_id"] == event_id
    assert booking["tickets"] == 2
    assert booking["total_price"] == 150.0
    assert booking["status"] == "confirmed"
    assert booking["booked_at"]

    events_response = client.get("/api/events", headers=user_headers)
    assert events_response.status_code == 200
    event = next(event for event in events_response.json() if event["id"] == event_id)
    assert event["seats_available"] == 3
