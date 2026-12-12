import os
import sqlite3
from pathlib import Path

DATABASE_PATH = Path(
    os.environ.get(
        "TICKETNEST_DATABASE_PATH",
        Path(__file__).resolve().parent.parent / "ticketnest.db",
    )
)


def get_connection() -> sqlite3.Connection:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL
        )
        """
    )
    return connection
