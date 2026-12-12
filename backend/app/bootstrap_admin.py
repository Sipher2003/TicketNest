import os
from contextlib import closing

from app.database import get_connection
from app.security import hash_password


def main() -> None:
    email = os.environ.get("TICKETNEST_ADMIN_EMAIL")
    password = os.environ.get("TICKETNEST_ADMIN_PASSWORD")
    if not email or not password:
        raise SystemExit(
            "Set TICKETNEST_ADMIN_EMAIL and TICKETNEST_ADMIN_PASSWORD "
            "to bootstrap the administrator account."
        )

    with closing(get_connection()) as connection:
        connection.execute(
            """
            INSERT INTO users (name, email, password_hash, role)
            VALUES (?, ?, ?, 'admin')
            ON CONFLICT(email) DO UPDATE SET
                password_hash = excluded.password_hash,
                role = 'admin'
            """,
            ("Administrator", email, hash_password(password)),
        )
        connection.commit()


if __name__ == "__main__":
    main()
