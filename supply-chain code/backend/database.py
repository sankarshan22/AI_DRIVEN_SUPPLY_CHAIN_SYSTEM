from collections.abc import Generator

from db import get_connection


def get_db() -> Generator:
    connection = get_connection()
    try:
        yield connection
    finally:
        connection.close()


def initialize_app_tables() -> None:
    connection = get_connection()
    try:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS app_users (
                user_id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                role TEXT NOT NULL CHECK (role IN ('MANAGER', 'STORE', 'WAREHOUSE')),
                store_id INTEGER,
                warehouse_id INTEGER,
                password_hash TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'INACTIVE')),
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CHECK (
                    (role = 'MANAGER' AND store_id IS NULL AND warehouse_id IS NULL)
                    OR (role = 'STORE' AND store_id IS NOT NULL AND warehouse_id IS NULL)
                    OR (role = 'WAREHOUSE' AND store_id IS NULL AND warehouse_id = 0)
                )
            );

            CREATE TABLE IF NOT EXISTS store_metadata (
                store_id INTEGER PRIMARY KEY,
                name TEXT NOT NULL DEFAULT '',
                address TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL DEFAULT '',
                manager_name TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        decision_table = connection.execute(
            """
            SELECT 1 FROM sqlite_master
            WHERE type = 'table' AND name = 'refill_decisions'
            """
        ).fetchone()
        if decision_table:
            columns = {
                row["name"]
                for row in connection.execute("PRAGMA table_info(refill_decisions)")
            }
            if "human_decision" not in columns:
                connection.execute(
                    """
                    ALTER TABLE refill_decisions
                    ADD COLUMN human_decision TEXT
                    CHECK (human_decision IS NULL OR human_decision IN ('accept', 'reject'))
                    """
                )
        connection.commit()
    finally:
        connection.close()


def get_store_ids(connection) -> list[int]:
    rows = connection.execute(
        """
        SELECT store_id FROM inventory WHERE store_id > 0
        UNION
        SELECT store_id FROM sales WHERE store_id > 0
        UNION
        SELECT store_id FROM store_metadata
        ORDER BY store_id
        """
    ).fetchall()
    return [int(row["store_id"]) for row in rows]
