from contextlib import closing

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.dependencies import get_current_user_id
from app.database import get_connection

router = APIRouter()


class EventResponse(BaseModel):
    id: int
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: str
    ticket_price: float
    seats_available: int


@router.get("", response_model=list[EventResponse])
def list_events(
    user_id: str = Depends(get_current_user_id),
) -> list[EventResponse]:
    with closing(get_connection()) as connection:
        rows = connection.execute(
            """
            SELECT id, event_code, name, venue, category, starts_at,
                   ticket_price, seats_available
            FROM events
            WHERE datetime(starts_at) > CURRENT_TIMESTAMP
            ORDER BY starts_at
            """
        ).fetchall()

    return [EventResponse(**dict(row)) for row in rows]
