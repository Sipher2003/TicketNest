import os
import subprocess
import sys
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from app.database import get_connection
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


def test_admin_can_update_event():
    admin_email = "admin@example.com"
    admin_password = "AdminPass123!"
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

    login = client.post(
        "/api/auth/login",
        json={"email": admin_email, "password": admin_password},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    create_response = client.post(
        "/api/events",
        headers=headers,
        json={
            "event_code": "UPDATE-001",
            "name": "Original Event Name",
            "venue": "City Arena",
            "category": "concert",
            "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 50.0,
            "seats_available": 100,
        },
    )
    assert create_response.status_code == 201
    event_id = create_response.json()["id"]

    response = client.put(
        f"/api/events/{event_id}",
        headers=headers,
        json={
            "event_code": "UPDATE-001",
            "name": "Updated Event Name",
            "venue": "City Arena",
            "category": "concert",
            "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 60.0,
            "seats_available": 120,
        },
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Updated Event Name"
    assert response.json()["ticket_price"] == 60.0
    assert response.json()["seats_available"] == 120


def test_admin_can_delete_event(monkeypatch):
    admin_email = "admin@example.com"
    admin_password = "AdminPass123!"
    monkeypatch.setenv("TICKETNEST_ADMIN_EMAIL", admin_email)
    monkeypatch.setenv("TICKETNEST_ADMIN_PASSWORD", admin_password)
    seed_result = subprocess.run(
        [sys.executable, "-m", "app.bootstrap_admin"],
        cwd=Path(__file__).resolve().parents[2],
        capture_output=True,
        text=True,
    )
    assert seed_result.returncode == 0, seed_result.stderr

    login = client.post(
        "/api/auth/login",
        json={"email": admin_email, "password": admin_password},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    create_response = client.post(
        "/api/events",
        headers=headers,
        json={
            "event_code": "DELETE-001",
            "name": "Event to Delete",
            "venue": "City Arena",
            "category": "concert",
            "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 50.0,
            "seats_available": 100,
        },
    )
    assert create_response.status_code == 201
    event_id = create_response.json()["id"]

    response = client.delete(f"/api/events/{event_id}", headers=headers)

    assert response.status_code == 204
    events_response = client.get("/api/events", headers=headers)
    assert events_response.status_code == 200
    assert all(event["id"] != event_id for event in events_response.json())


def test_search_events_filters_by_partial_name():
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
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    starts_at = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    with closing(get_connection()) as connection:
        connection.executemany(
            """
            INSERT INTO events (
                event_code, name, venue, category, starts_at,
                ticket_price, seats_available
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ("JAZZ-001", "Midnight Jazz Session", "Blue Room", "concert", starts_at, 40, 80),
                ("ROCK-001", "Rock Festival", "City Arena", "concert", starts_at, 60, 200),
            ],
        )
        connection.commit()

    response = client.get(
        "/api/events/search",
        params={"name": "Jazz"},
        headers=headers,
    )

    assert response.status_code == 200
    assert [event["event_code"] for event in response.json()] == ["JAZZ-001"]


def test_admin_can_add_seats_to_event(monkeypatch):
    admin_email = "admin@example.com"
    admin_password = "AdminPass123!"
    monkeypatch.setenv("TICKETNEST_ADMIN_EMAIL", admin_email)
    monkeypatch.setenv("TICKETNEST_ADMIN_PASSWORD", admin_password)
    seed_result = subprocess.run(
        [sys.executable, "-m", "app.bootstrap_admin"],
        cwd=Path(__file__).resolve().parents[2],
        capture_output=True,
        text=True,
    )
    assert seed_result.returncode == 0, seed_result.stderr

    login = client.post(
        "/api/auth/login",
        json={"email": admin_email, "password": admin_password},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    create_response = client.post(
        "/api/events",
        headers=headers,
        json={
            "event_code": "ADD-SEATS-001",
            "name": "Seat Addition Concert",
            "venue": "City Arena",
            "category": "concert",
            "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 50.0,
            "seats_available": 5,
        },
    )
    assert create_response.status_code == 201
    event_id = create_response.json()["id"]

    response = client.post(
        f"/api/events/{event_id}/add-seats",
        headers=headers,
        json={"seats": 3},
    )

    assert response.status_code == 200
    assert response.json()["seats_available"] == 8
