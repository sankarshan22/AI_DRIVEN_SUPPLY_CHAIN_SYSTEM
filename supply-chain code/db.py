"""Shared SQLite connection helper used by the sell service.

The active consumer is sell_app.py, which uses get_connection() for the
store, medicine, inventory, and sales API endpoints. The helper keeps the
database path and SQLite row/foreign-key settings in one place.
"""

import sqlite3
import os
from pathlib import Path

DB_PATH = Path(
    os.environ.get(
        "PHARMACY_DB_PATH",
        str(Path(__file__).resolve().parent / "pharmacy_inventory.db"),
    )
)


def get_connection():
    connection = sqlite3.connect(DB_PATH, timeout=30, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection