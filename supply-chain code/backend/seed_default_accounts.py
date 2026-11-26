import argparse
import os
import sqlite3

from backend.database import get_connection, get_store_ids, initialize_app_tables
from backend.security import hash_password


def seed_default_accounts(
    manager_password: str,
    store_password_suffix: str,
    warehouse_password: str,
    reset_manager_password: bool = False,
) -> dict[str, int]:
    if not manager_password or not store_password_suffix or not warehouse_password:
        raise ValueError("Manager, store, and warehouse bootstrap passwords are required.")

    connection = get_connection()
    counts = {"created": 0, "skipped": 0, "manager_password_reset": 0}
    try:
        store_ids = get_store_ids(connection)
        expected_accounts = [
            ("manager", "Manager", "manager@pharmacy.example.com", "MANAGER", None, None, manager_password)
        ]
        for store_id in store_ids:
            username = f"s{store_id}"
            expected_accounts.append(
                (
                    username,
                    f"Store #{store_id}",
                    f"{username}@pharmacy.example.com",
                    "STORE",
                    store_id,
                    None,
                    f"{username}{store_password_suffix}",
                )
            )
        expected_accounts.append(
            (
                "warehouse",
                "Warehouse",
                "warehouse@pharmacy.example.com",
                "WAREHOUSE",
                None,
                0,
                warehouse_password,
            )
        )

        connection.execute("BEGIN IMMEDIATE")
        for username, name, email, role, store_id, warehouse_id, password in expected_accounts:
            existing = connection.execute(
                """
                SELECT user_id, role, store_id, warehouse_id
                FROM app_users WHERE username = ? COLLATE NOCASE
                """,
                (username,),
            ).fetchone()
            if existing is not None:
                scope_matches = (
                    existing["role"] == role
                    and existing["store_id"] == store_id
                    and existing["warehouse_id"] == warehouse_id
                )
                if not scope_matches:
                    raise ValueError(
                        f"Existing account {username!r} has a different role or facility assignment."
                    )
                if username == "manager" and reset_manager_password:
                    connection.execute(
                        """
                        UPDATE app_users
                        SET password_hash = ?, updated_at = CURRENT_TIMESTAMP
                        WHERE user_id = ?
                        """,
                        (hash_password(password), existing["user_id"]),
                    )
                    counts["manager_password_reset"] += 1
                else:
                    counts["skipped"] += 1
                continue

            connection.execute(
                """
                INSERT INTO app_users
                    (username, name, email, role, store_id, warehouse_id, password_hash)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (username, name, email, role, store_id, warehouse_id, hash_password(password)),
            )
            counts["created"] += 1
        connection.commit()
        return counts
    except (sqlite3.IntegrityError, ValueError):
        connection.rollback()
        raise
    finally:
        connection.close()


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Create missing manager, store, and warehouse login accounts once."
    )
    parser.add_argument(
        "--reset-manager-password",
        action="store_true",
        help="Set the existing manager account to the supplied bootstrap password.",
    )
    args = parser.parse_args()

    manager_password = os.environ.get("PHARMACY_SEED_MANAGER_PASSWORD")
    store_password_suffix = os.environ.get("PHARMACY_SEED_STORE_PASSWORD_SUFFIX")
    warehouse_password = os.environ.get("PHARMACY_SEED_WAREHOUSE_PASSWORD")
    if not all((manager_password, store_password_suffix, warehouse_password)):
        raise SystemExit(
            "Set PHARMACY_SEED_MANAGER_PASSWORD, PHARMACY_SEED_STORE_PASSWORD_SUFFIX, "
            "and PHARMACY_SEED_WAREHOUSE_PASSWORD for this one-time command."
        )

    initialize_app_tables()
    try:
        counts = seed_default_accounts(
            manager_password,
            store_password_suffix,
            warehouse_password,
            reset_manager_password=args.reset_manager_password,
        )
    except (sqlite3.IntegrityError, ValueError) as exc:
        raise SystemExit(f"Default accounts were not seeded: {exc}") from exc

    print(
        "Account bootstrap complete: "
        f"{counts['created']} created, {counts['skipped']} already present, "
        f"{counts['manager_password_reset']} manager password reset."
    )


if __name__ == "__main__":
    main()
