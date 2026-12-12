from fastapi import FastAPI

from app.api.routes.bookings import router as bookings_router
from app.api.routes.auth import router as auth_router
from app.api.routes.events import router as events_router

app = FastAPI()
app.include_router(auth_router, prefix="/api/auth", tags=["auth"])
app.include_router(events_router, prefix="/api/events", tags=["events"])
app.include_router(bookings_router, prefix="/api/bookings", tags=["bookings"])
