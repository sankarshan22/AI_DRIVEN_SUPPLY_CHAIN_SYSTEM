import getpass
import sqlite3

from backend.database import get_connection, initialize_app_tables
from backend.security import hash_password


def main() -> None:
    initialize_app_tables()
    username = input("Manager username: ").strip()
    name = input("Manager name: ").strip()
    email = input("Manager email: ").strip()
    password = getpass.getpass("Manager password (at least 12 characters): ")
    if len(password) < 12:
        raise SystemExit("Password must contain at least 12 characters.")

    connection = get_connection()
    try:
        connection.execute(
            """
            INSERT INTO app_users (username, name, email, role, password_hash)
            VALUES (?, ?, ?, 'MANAGER', ?)
            """,
            (username, name, email, hash_password(password)),
        )
        connection.commit()
    except sqlite3.IntegrityError as exc:
        connection.rollback()
        raise SystemExit("Could not create manager: username or email already exists.") from exc
    finally:
        connection.close()
    print("Manager account created.")


if __name__ == "__main__":
    main()
