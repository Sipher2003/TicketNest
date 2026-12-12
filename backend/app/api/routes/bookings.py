from contextlib import closing
from typing import Literal

from fastapi import APIRouter, Depends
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
