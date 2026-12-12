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

    zero_ticket_response = client.post(
        f"/api/events/{event_id}/book",
        headers=user_headers,
        json={"tickets": 0},
    )
    assert zero_ticket_response.status_code == 422

    over_capacity_response = client.post(
        f"/api/events/{event_id}/book",
        headers=user_headers,
        json={"tickets": 4},
    )
    assert over_capacity_response.status_code == 409

    events_response = client.get("/api/events", headers=user_headers)
    assert events_response.status_code == 200
    event = next(event for event in events_response.json() if event["id"] == event_id)
    assert event["seats_available"] == 3


def test_user_can_view_only_their_own_bookings():
    first_user = client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "SecurePass123!",
        },
    )
    second_user = client.post(
        "/api/auth/register",
        json={
            "name": "Grace Hopper",
            "email": "grace@example.com",
            "password": "AnotherPass123!",
        },
    )
    assert first_user.status_code == 201
    assert second_user.status_code == 201

    booked_at = datetime.now(timezone.utc).isoformat()
    starts_at = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    with closing(get_connection()) as connection:
        event_cursor = connection.execute(
            """
            INSERT INTO events (
                event_code, name, venue, category, starts_at,
                ticket_price, seats_available
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "MY-BOOKINGS-001",
                "My Bookings Concert",
                "City Arena",
                "concert",
                starts_at,
                40,
                20,
            ),
        )
        event_id = event_cursor.lastrowid
        first_booking = connection.execute(
            """
            INSERT INTO bookings (
                user_id, event_id, tickets, total_price, booked_at, status
            ) VALUES (?, ?, ?, ?, ?, 'confirmed')
            """,
            (first_user.json()["id"], event_id, 2, 80.0, booked_at),
        )
        connection.execute(
            """
            INSERT INTO bookings (
                user_id, event_id, tickets, total_price, booked_at, status
            ) VALUES (?, ?, ?, ?, ?, 'confirmed')
            """,
            (second_user.json()["id"], event_id, 1, 40.0, booked_at),
        )
        connection.commit()

    login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "SecurePass123!"},
    )
    assert login.status_code == 200
    response = client.get(
        "/api/bookings/me",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
    )

    assert response.status_code == 200
    assert [booking["id"] for booking in response.json()] == [
        first_booking.lastrowid
    ]


def test_only_booking_owner_can_cancel_and_seats_are_restored():
    registration = client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "SecurePass123!",
        },
    )
    assert registration.status_code == 201
    other_registration = client.post(
        "/api/auth/register",
        json={
            "name": "Grace Hopper",
            "email": "grace@example.com",
            "password": "AnotherPass123!",
        },
    )
    assert other_registration.status_code == 201

    starts_at = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    booked_at = datetime.now(timezone.utc).isoformat()
    with closing(get_connection()) as connection:
        event_cursor = connection.execute(
            """
            INSERT INTO events (
                event_code, name, venue, category, starts_at,
                ticket_price, seats_available
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "CANCEL-001",
                "Cancellation Test Concert",
                "City Arena",
                "concert",
                starts_at,
                40,
                3,
            ),
        )
        event_id = event_cursor.lastrowid
        booking_cursor = connection.execute(
            """
            INSERT INTO bookings (
                user_id, event_id, tickets, total_price, booked_at, status
            ) VALUES (?, ?, ?, ?, ?, 'confirmed')
            """,
            (registration.json()["id"], event_id, 2, 80.0, booked_at),
        )
        connection.commit()

    login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "SecurePass123!"},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    other_login = client.post(
        "/api/auth/login",
        json={"email": "grace@example.com", "password": "AnotherPass123!"},
    )
    assert other_login.status_code == 200
    other_headers = {
        "Authorization": f"Bearer {other_login.json()['access_token']}"
    }
    unauthorized_cancel = client.post(
        f"/api/bookings/{booking_cursor.lastrowid}/cancel",
        headers=other_headers,
    )
    assert unauthorized_cancel.status_code == 403

    response = client.post(
        f"/api/bookings/{booking_cursor.lastrowid}/cancel",
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"
    duplicate_cancel = client.post(
        f"/api/bookings/{booking_cursor.lastrowid}/cancel",
        headers=headers,
    )
    assert duplicate_cancel.status_code == 409

    events_response = client.get("/api/events", headers=headers)
    assert events_response.status_code == 200
    event = next(event for event in events_response.json() if event["id"] == event_id)
    assert event["seats_available"] == 5


def test_cannot_book_event_that_has_already_started():
    registration = client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "password": "SecurePass123!",
        },
    )
    assert registration.status_code == 201

    starts_at = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    with closing(get_connection()) as connection:
        event_cursor = connection.execute(
            """
            INSERT INTO events (
                event_code, name, venue, category, starts_at,
                ticket_price, seats_available
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "PAST-001",
                "Past Concert",
                "City Arena",
                "concert",
                starts_at,
                40,
                5,
            ),
        )
        event_id = event_cursor.lastrowid
        connection.commit()

    login = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": "SecurePass123!"},
    )
    assert login.status_code == 200
    response = client.post(
        f"/api/events/{event_id}/book",
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
        json={"tickets": 2},
    )

    assert response.status_code == 409
    with closing(get_connection()) as connection:
        event = connection.execute(
            "SELECT seats_available FROM events WHERE id = ?",
            (event_id,),
        ).fetchone()
        booking_count = connection.execute(
            "SELECT COUNT(*) FROM bookings WHERE event_id = ?",
            (event_id,),
        ).fetchone()[0]

    assert event["seats_available"] == 5
    assert booking_count == 0
