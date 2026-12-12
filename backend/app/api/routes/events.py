from contextlib import closing
import sqlite3
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.api.dependencies import get_current_admin_id, get_current_user_id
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


class EventCreateRequest(BaseModel):
    event_code: str = Field(min_length=1)
    name: str = Field(min_length=1)
    venue: str = Field(min_length=1)
    category: str = Field(min_length=1)
    starts_at: datetime
    ticket_price: float = Field(ge=0)
    seats_available: int = Field(ge=0)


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


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_event(
    request: EventCreateRequest,
    admin_id: str = Depends(get_current_admin_id),
) -> EventResponse:
    starts_at = request.starts_at
    if starts_at.tzinfo is None:
        starts_at = starts_at.replace(tzinfo=timezone.utc)

    try:
        with closing(get_connection()) as connection:
            cursor = connection.execute(
                """
                INSERT INTO events (
                    event_code, name, venue, category, starts_at,
                    ticket_price, seats_available
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    request.event_code,
                    request.name,
                    request.venue,
                    request.category,
                    starts_at.isoformat(),
                    request.ticket_price,
                    request.seats_available,
                ),
            )
            connection.commit()
            event = connection.execute(
                """
                SELECT id, event_code, name, venue, category, starts_at,
                       ticket_price, seats_available
                FROM events WHERE id = ?
                """,
                (cursor.lastrowid,),
            ).fetchone()
    except sqlite3.IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this event code already exists.",
        ) from error

    return EventResponse(**dict(event))


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    request: EventCreateRequest,
    admin_id: str = Depends(get_current_admin_id),
) -> EventResponse:
    starts_at = request.starts_at
    if starts_at.tzinfo is None:
        starts_at = starts_at.replace(tzinfo=timezone.utc)

    try:
        with closing(get_connection()) as connection:
            cursor = connection.execute(
                """
                UPDATE events
                SET event_code = ?, name = ?, venue = ?, category = ?,
                    starts_at = ?, ticket_price = ?, seats_available = ?
                WHERE id = ?
                """,
                (
                    request.event_code,
                    request.name,
                    request.venue,
                    request.category,
                    starts_at.isoformat(),
                    request.ticket_price,
                    request.seats_available,
                    event_id,
                ),
            )
            if cursor.rowcount == 0:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Event not found.",
                )
            connection.commit()
            event = connection.execute(
                """
                SELECT id, event_code, name, venue, category, starts_at,
                       ticket_price, seats_available
                FROM events WHERE id = ?
                """,
                (event_id,),
            ).fetchone()
    except sqlite3.IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this event code already exists.",
        ) from error

    return EventResponse(**dict(event))


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    admin_id: str = Depends(get_current_admin_id),
) -> Response:
    with closing(get_connection()) as connection:
        cursor = connection.execute(
            "DELETE FROM events WHERE id = ?",
            (event_id,),
        )
        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found.",
            )
        connection.commit()

    return Response(status_code=status.HTTP_204_NO_CONTENT)
