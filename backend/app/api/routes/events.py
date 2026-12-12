from contextlib import closing
import sqlite3
from datetime import date, datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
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


class BookingRequest(BaseModel):
    tickets: int = Field(ge=1, strict=True)


class AddSeatsRequest(BaseModel):
    seats: int = Field(ge=1, strict=True)


class BookingResponse(BaseModel):
    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: str
    status: Literal["confirmed", "cancelled"]


@router.get("/search", response_model=list[EventResponse])
def search_events(
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    user_id: str = Depends(get_current_user_id),
) -> list[EventResponse]:
    if start_date is not None and end_date is not None and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start_date must be on or before end_date.",
        )
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="min_price must be less than or equal to max_price.",
        )

    conditions = ["datetime(starts_at) > CURRENT_TIMESTAMP"]
    parameters: list[str | float] = []
    for column, value in (
        ("name", name),
        ("venue", venue),
        ("category", category),
    ):
        if value is not None and value.strip():
            conditions.append(f"LOWER({column}) LIKE LOWER(?)")
            parameters.append(f"%{value.strip()}%")
    if start_date is not None:
        conditions.append("date(starts_at) >= ?")
        parameters.append(start_date.isoformat())
    if end_date is not None:
        conditions.append("date(starts_at) <= ?")
        parameters.append(end_date.isoformat())
    if min_price is not None:
        conditions.append("ticket_price >= ?")
        parameters.append(min_price)
    if max_price is not None:
        conditions.append("ticket_price <= ?")
        parameters.append(max_price)

    query = f"""
        SELECT id, event_code, name, venue, category, starts_at,
               ticket_price, seats_available
        FROM events
        WHERE {" AND ".join(conditions)}
        ORDER BY starts_at
    """
    with closing(get_connection()) as connection:
        rows = connection.execute(query, parameters).fetchall()

    return [EventResponse(**dict(row)) for row in rows]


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


@router.post(
    "/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event(
    event_id: int,
    request: BookingRequest,
    user_id: str = Depends(get_current_user_id),
) -> BookingResponse:
    with closing(get_connection()) as connection:
        connection.execute("BEGIN IMMEDIATE")
        event = connection.execute(
            """
            SELECT starts_at, ticket_price, seats_available
            FROM events WHERE id = ?
            """,
            (event_id,),
        ).fetchone()
        if event is None:
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found.",
            )

        starts_at = datetime.fromisoformat(event["starts_at"])
        if starts_at.tzinfo is None:
            starts_at = starts_at.replace(tzinfo=timezone.utc)
        if starts_at <= datetime.now(timezone.utc):
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Tickets cannot be booked for an event that has already started.",
            )
        if request.tickets > event["seats_available"]:
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Requested tickets exceed the available seats.",
            )

        cursor = connection.execute(
            """
            UPDATE events
            SET seats_available = seats_available - ?
            WHERE id = ? AND seats_available >= ?
            """,
            (request.tickets, event_id, request.tickets),
        )
        if cursor.rowcount != 1:
            connection.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Requested tickets exceed the available seats.",
            )

        booked_at = datetime.now(timezone.utc).isoformat()
        total_price = event["ticket_price"] * request.tickets
        booking_cursor = connection.execute(
            """
            INSERT INTO bookings (
                user_id, event_id, tickets, total_price, booked_at, status
            ) VALUES (?, ?, ?, ?, ?, 'confirmed')
            """,
            (user_id, event_id, request.tickets, total_price, booked_at),
        )
        connection.commit()

    return BookingResponse(
        id=booking_cursor.lastrowid,
        user_id=int(user_id),
        event_id=event_id,
        tickets=request.tickets,
        total_price=total_price,
        booked_at=booked_at,
        status="confirmed",
    )


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_event_seats(
    event_id: int,
    request: AddSeatsRequest,
    admin_id: str = Depends(get_current_admin_id),
) -> EventResponse:
    with closing(get_connection()) as connection:
        cursor = connection.execute(
            """
            UPDATE events
            SET seats_available = seats_available + ?
            WHERE id = ?
            """,
            (request.seats, event_id),
        )
        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found.",
            )
        event = connection.execute(
            """
            SELECT id, event_code, name, venue, category, starts_at,
                   ticket_price, seats_available
            FROM events WHERE id = ?
            """,
            (event_id,),
        ).fetchone()
        connection.commit()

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
    try:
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
    except sqlite3.IntegrityError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with existing bookings cannot be deleted.",
        ) from error

    return Response(status_code=status.HTTP_204_NO_CONTENT)
