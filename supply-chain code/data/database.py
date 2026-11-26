import sqlite3
from pathlib import Path

# Create database
DB_PATH = Path(__file__).resolve().parent.parent / "pharmacy_inventory.db"
connection = sqlite3.connect(DB_PATH)
cursor = connection.cursor()

# Enable foreign key support
cursor.execute("PRAGMA foreign_keys = ON")


# 1. Medicines table
cursor.execute("""
CREATE TABLE IF NOT EXISTS medicines (
    medicine_id INTEGER PRIMARY KEY AUTOINCREMENT,
    medicine_name TEXT NOT NULL UNIQUE,
    tablets_per_strip INTEGER NOT NULL,
    unit_price REAL NOT NULL
);
""")

# 2. Inventory table
cursor.execute("""
CREATE TABLE IF NOT EXISTS inventory (
    inventory_id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_id INTEGER NOT NULL,
    medicine_id INTEGER NOT NULL,
    batch_id TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 0,
    expiry_date DATE NOT NULL,

    FOREIGN KEY (medicine_id)
        REFERENCES medicines(medicine_id)
);
""")


# 3. Sales table
cursor.execute("""
CREATE TABLE IF NOT EXISTS sales (
    sale_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id INTEGER NOT NULL,
    medicine_id INTEGER NOT NULL,
    quantity REAL NOT NULL,
    unit_price REAL NOT NULL,
    total_cost REAL NOT NULL,
    sale_date DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (medicine_id)
        REFERENCES medicines(medicine_id)
);
""")


# 4. Vendor medicines table
cursor.execute("""
CREATE TABLE IF NOT EXISTS vendor_medicines (
    vendor_medicine_id INTEGER PRIMARY KEY AUTOINCREMENT,
    vendor_id INTEGER NOT NULL,
    medicine_id INTEGER NOT NULL,
    unit_cost REAL NOT NULL,
    expiry_date DATE NOT NULL,
    lead_time_days INTEGER NOT NULL,

    FOREIGN KEY (medicine_id)
        REFERENCES medicines(medicine_id),

    UNIQUE (vendor_id, medicine_id, expiry_date)
);
""")


# 5. Orders table
cursor.execute("""
CREATE TABLE IF NOT EXISTS orders (
    order_id INTEGER PRIMARY KEY AUTOINCREMENT,
    vendor_id INTEGER NOT NULL,
    medicine_id INTEGER NOT NULL,
    quantity REAL NOT NULL,

    FOREIGN KEY (medicine_id)
        REFERENCES medicines(medicine_id)
);
""")

# 6. Refill jobs table
cursor.execute("""
CREATE TABLE IF NOT EXISTS refill_jobs (
    job_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id      INTEGER NOT NULL,
    medicine_id   INTEGER NOT NULL,
    quantity      INTEGER NOT NULL,
    status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN
                  ('pending','in_progress','done','failed')),
    attempts      INTEGER NOT NULL DEFAULT 0,
    locked_at     TEXT,
    last_error    TEXT,
    created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
""")

# 7. Refill decisions table
cursor.execute("""
CREATE TABLE IF NOT EXISTS refill_decisions (
    decision_id            INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id                 INTEGER NOT NULL,
    agent_type             TEXT NOT NULL
                           CHECK (agent_type IN ('store','warehouse')),
    refill_needed          INTEGER NOT NULL CHECK (refill_needed IN (0,1)),
    replenishment_quantity INTEGER,
    replenishment_message  TEXT,
    created_at             TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (job_id) REFERENCES refill_jobs(job_id),
    UNIQUE (job_id, agent_type)
);
""")


# Save changes
connection.commit()

print("Database and tables created successfully.")

# Close database
connection.close()