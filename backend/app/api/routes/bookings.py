from contextlib import closing
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.api.dependencies import get_current_user_id
from app.database import get_connection

router = APIRouter()


class BookingHistoryItem(BaseModel):
    id: int
    event_id: int
    event_code: str
    event_name: str
    venue: str
    category: str
    starts_at: str
    tickets: int
    total_price: float
    booked_at: str
    status: Literal["confirmed", "cancelled"]


class BookingCancellationResponse(BaseModel):
    id: int
    status: Literal["cancelled"]


@router.get("/me", response_model=list[BookingHistoryItem])
def get_my_bookings(
    user_id: str = Depends(get_current_user_id),
) -> list[BookingHistoryItem]:
    with closing(get_connection()) as connection:
        rows = connection.execute(
            """
            SELECT b.id, b.event_id, e.event_code, e.name AS event_name,
                   e.venue, e.category, e.starts_at, b.tickets,
                   b.total_price, b.booked_at, b.status
            FROM bookings AS b
            JOIN events AS e ON e.id = b.event_id
            WHERE b.user_id = ?
            ORDER BY b.booked_at DESC, b.id DESC
            """,
            (user_id,),
        ).fetchall()

    return [BookingHistoryItem(**dict(row)) for row in rows]


@router.post(
    "/{booking_id}/cancel",
    response_model=BookingCancellationResponse,
)
def cancel_booking(
    booking_id: int,
    user_id: str = Depends(get_current_user_id),
) -> BookingCancellationResponse:
    with closing(get_connection()) as connection:
        connection.execute("BEGIN IMMEDIATE")
        booking = connection.execute(
            """
            SELECT b.user_id, b.event_id, b.tickets, b.status, e.starts_at
            FROM bookings AS b
            JOIN events AS e ON e.id = b.event_id
            WHERE b.id = ?
            """,
            (booking_id,),
        ).fetchone()
        if booking is None:
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Booking not found.",
            )
        if booking["user_id"] != int(user_id):
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only cancel your own bookings.",
            )
        if booking["status"] != "confirmed":
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Booking has already been cancelled.",
            )

        starts_at = datetime.fromisoformat(booking["starts_at"])
        if starts_at.tzinfo is None:
            starts_at = starts_at.replace(tzinfo=timezone.utc)
        if starts_at <= datetime.now(timezone.utc):
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bookings cannot be cancelled after the event has started.",
            )

        cursor = connection.execute(
            """
            UPDATE bookings
            SET status = 'cancelled'
            WHERE id = ? AND user_id = ? AND status = 'confirmed'
            """,
            (booking_id, user_id),
        )
        if cursor.rowcount != 1:
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Booking has already been cancelled.",
            )
        connection.execute(
            "UPDATE events SET seats_available = seats_available + ? WHERE id = ?",
            (booking["tickets"], booking["event_id"]),
        )
        connection.commit()

    return BookingCancellationResponse(id=booking_id, status="cancelled")
