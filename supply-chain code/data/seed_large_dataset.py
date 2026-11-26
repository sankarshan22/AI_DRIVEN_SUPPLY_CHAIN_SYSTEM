# import sqlite3
# import random
# from datetime import datetime, date, timedelta

# DB_PATH = "pharmacy_inventory.db"

# def seed_database():
#     conn = sqlite3.connect(DB_PATH)
#     cursor = conn.cursor()
#     cursor.execute("PRAGMA foreign_keys = ON")

#     print("--- Starting Large Dataset Seeding ---")

#     # 1. Insert Medicines (Existing 5 + New 10)
#     new_medicines = [
#         (1, "Paracetamol 500mg", 10, 20.00),
#         (2, "Amoxicillin 500mg", 10, 80.00),
#         (3, "Ibuprofen 400mg", 10, 40.00),
#         (4, "Azithromycin 500mg", 10, 100.00),
#         (5, "Cetirizine 10mg", 10, 30.00),
#         (6, "Pantoprazole 40mg", 10, 55.00),
#         (7, "Metformin 500mg", 10, 25.00),
#         (8, "Amlodipine 5mg", 10, 35.00),
#         (9, "Diclofenac 50mg", 10, 45.00),
#         (10, "Omeprazole 20mg", 10, 50.00),
#         (11, "Levocetirizine 5mg", 10, 35.00),
#         (12, "Montelukast 10mg", 10, 90.00),
#         (13, "Ondansetron 4mg", 10, 40.00),
#         (14, "Losartan 50mg", 10, 60.00),
#         (15, "Atorvastatin 10mg", 10, 85.00)
#     ]

#     for med in new_medicines:
#         cursor.execute("""
#             INSERT OR REPLACE INTO medicines (medicine_id, medicine_name, tablets_per_strip, unit_price)
#             VALUES (?, ?, ?, ?)
#         """, med)

#     print(f"[OK] Medicines table populated with {len(new_medicines)} items.")

#     # 2. Clear old sales and re-populate continuous daily sales (Jan 1, 2026 to Sep 6, 2026)
#     cursor.execute("DELETE FROM sales")
    
#     start_date = date(2026, 1, 1)
#     end_date = date(2026, 9, 6)
#     delta_days = (end_date - start_date).days + 1

#     # Base popularity weights for each medicine (average strips sold per transaction attempt)
#     med_weights = {
#         1: (0.8, 1.0, 5.0),    # Paracetamol: high freq, 1.0-5.0 strips
#         2: (0.4, 0.5, 2.0),    # Amoxicillin: med freq, 0.5-2.0 strips
#         3: (0.6, 1.0, 3.0),    # Ibuprofen: med-high freq
#         4: (0.3, 0.5, 1.5),    # Azithromycin: lower freq
#         5: (0.5, 1.0, 2.5),    # Cetirizine: med freq
#         6: (0.7, 1.0, 3.0),    # Pantoprazole: high freq
#         7: (0.8, 1.5, 4.0),    # Metformin: chronic, high freq
#         8: (0.75, 1.0, 3.0),   # Amlodipine: chronic, high freq
#         9: (0.5, 0.5, 2.0),    # Diclofenac: painkiller
#         10: (0.65, 1.0, 3.0),  # Omeprazole: high freq
#         11: (0.5, 0.5, 2.0),   # Levocetirizine
#         12: (0.4, 1.0, 2.0),   # Montelukast
#         13: (0.35, 0.5, 1.5),  # Ondansetron
#         14: (0.7, 1.0, 3.0),   # Losartan: chronic
#         15: (0.75, 1.0, 3.0)   # Atorvastatin: chronic
#     }

#     price_map = {med[0]: med[3] for med in new_medicines}

#     sales_records = []
#     random.seed(42) # Reproducible realistic distribution

#     for day_idx in range(delta_days):
#         current_dt = start_date + timedelta(days=day_idx)
#         dow = current_dt.weekday() # 0 = Monday, 6 = Sunday
#         # Weekend / Monday multiplier
#         dow_mult = 1.2 if dow in [0, 5] else (0.9 if dow == 6 else 1.0)

#         for store_id in range(1, 11):
#             # Store size multiplier
#             store_mult = 0.8 + (store_id * 0.04)

#             for med_id in range(1, 16):
#                 prob, min_q, max_q = med_weights[med_id]
#                 effective_prob = min(0.95, prob * dow_mult * (0.85 + random.random() * 0.3))

#                 if random.random() < effective_prob:
#                     # Generate 1 to 3 transactions for this medicine on this day if active
#                     num_tx = random.randint(1, 2) if effective_prob > 0.6 else 1
#                     for _ in range(num_tx):
#                         raw_qty = random.uniform(min_q, max_q) * store_mult
#                         qty = round(raw_qty, 1)
#                         if qty <= 0:
#                             continue
                        
#                         unit_p = price_map[med_id]
#                         total_c = round(qty * unit_p, 2)
                        
#                         hour = random.randint(8, 20)
#                         minute = random.randint(0, 59)
#                         second = random.randint(0, 59)
#                         sale_timestamp = f"{current_dt.isoformat()} {hour:02d}:{minute:02d}:{second:02d}"

#                         sales_records.append((
#                             store_id,
#                             med_id,
#                             qty,
#                             unit_p,
#                             total_c,
#                             sale_timestamp
#                         ))

#     cursor.executemany("""
#         INSERT INTO sales (store_id, medicine_id, quantity, unit_price, total_cost, sale_date)
#         VALUES (?, ?, ?, ?, ?, ?)
#     """, sales_records)

#     print(f"[OK] Sales table populated with {len(sales_records)} continuous transactions (2026-01-01 to 2026-09-06).")

#     # 3. Clear and Populate Inventory Table (Warehouse + Stores)
#     cursor.execute("DELETE FROM inventory")

#     inventory_records = []
#     today = date(2026, 9, 6)

#     # Helper to generate batch_id following location prefix + month/year code (e.g. W-327, S1-826, S10-0827)
#     def format_batch_id(prefix: str, exp_dt: date) -> str:
#         month_part = f"{exp_dt.month}"
#         year_part = f"{exp_dt.year % 100:02d}"
#         return f"{prefix}-{month_part}{year_part}"

#     # Warehouse (Location 0) - Bulk stock for all 15 medicines with far future expiry
#     for med_id in range(1, 16):
#         exp_dt = today + timedelta(days=random.randint(200, 500))
#         batch_code = format_batch_id("W", exp_dt)
#         qty = round(random.uniform(500.0, 1500.0), 1)
#         inventory_records.append((0, med_id, batch_code, qty, exp_dt.isoformat()))

#     # Stores 1..10 Inventory Batches (Active, Near-Expiry < 21 days, Expired)
#     for store_id in range(1, 11):
#         store_prefix = f"S{store_id}"
#         for med_id in range(1, 16):
#             # 1. Normal Active Batch (Expiry in 2027/2028)
#             exp_dt_active = today + timedelta(days=random.randint(120, 400))
#             batch_active = format_batch_id(store_prefix, exp_dt_active)
#             qty_active = round(random.uniform(30.0, 150.0), 1)
#             inventory_records.append((store_id, med_id, batch_active, qty_active, exp_dt_active.isoformat()))

#             # 2. Selective Near-Expiry Batches (Expiring in 5 to 20 days) for specific stores
#             if (store_id + med_id) % 3 == 0:
#                 days_left = random.randint(4, 20)
#                 exp_dt_near = today + timedelta(days=days_left)
#                 batch_near = format_batch_id(store_prefix, exp_dt_near)
#                 qty_near = round(random.uniform(15.0, 60.0), 1)
#                 inventory_records.append((store_id, med_id, batch_near, qty_near, exp_dt_near.isoformat()))

#             # 3. Selective Expired Batches (Expired 10 to 90 days ago)
#             if (store_id * med_id) % 7 == 0:
#                 days_ago = random.randint(10, 90)
#                 exp_dt_expired = today - timedelta(days=days_ago)
#                 batch_expired = format_batch_id(store_prefix, exp_dt_expired)
#                 qty_expired = round(random.uniform(10.0, 40.0), 1)
#                 inventory_records.append((store_id, med_id, batch_expired, qty_expired, exp_dt_expired.isoformat()))

#     cursor.executemany("""
#         INSERT INTO inventory (location_id, medicine_id, batch_id, quantity, expiry_date)
#         VALUES (?, ?, ?, ?, ?)
#     """, inventory_records)

#     print(f"[OK] Inventory table populated with {len(inventory_records)} batch records across warehouse and stores.")

#     conn.commit()
#     conn.close()
#     print("=== Large Dataset Population Complete ===")

# if __name__ == "__main__":
#     seed_database()


import sqlite3


def main():
    connection = sqlite3.connect("pharmacy_inventory.db")
    cursor = connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON")

    # (vendor_id, medicine_id, unit_cost, expiry_date, lead_time_days)
    vendor_data = [
        # 1 Paracetamol 500mg (price 20)
        (1, 1, 12.80, "2028-02-29", 4),
        (2, 1, 14.40, "2028-04-30", 2),
        (3, 1, 16.60, "2028-06-30", 1),

        # 2 Amoxicillin 500mg (price 80)
        (1, 2, 50.40, "2028-03-31", 5),
        (3, 2, 65.60, "2028-07-31", 1),

        # 3 Ibuprofen 400mg (price 40)
        (1, 3, 25.20, "2028-01-31", 4),
        (2, 3, 29.20, "2028-05-31", 3),
        (4, 3, 28.40, "2028-08-31", 2),

        # 4 Azithromycin 500mg (price 100)
        (2, 4, 72.00, "2028-06-30", 3),
        (3, 4, 82.00, "2028-09-30", 1),

        # 5 Cetirizine 10mg (price 30)
        (1, 5, 18.90, "2028-04-30", 5),
        (3, 5, 24.60, "2028-10-31", 2),
        (4, 5, 21.30, "2028-07-31", 2),

        # 6 Pantoprazole 40mg (price 55)
        (2, 6, 39.60, "2028-05-31", 2),
        (4, 6, 38.50, "2028-08-31", 3),

        # 7 Metformin 500mg (price 25)
        (1, 7, 15.50, "2028-03-31", 4),
        (2, 7, 18.25, "2028-06-30", 2),
        (3, 7, 20.00, "2028-11-30", 1),

        # 8 Amlodipine 5mg (price 35)
        (1, 8, 22.05, "2028-02-29", 5),
        (4, 8, 25.20, "2028-09-30", 2),

        # 9 Diclofenac 50mg (price 45)
        (2, 9, 32.40, "2028-04-30", 3),
        (3, 9, 36.90, "2028-08-31", 1),
        (4, 9, 31.50, "2028-12-31", 2),

        # 10 Omeprazole 20mg (price 50)
        (1, 10, 31.00, "2028-05-31", 4),
        (3, 10, 41.00, "2028-10-31", 2),

        # 11 Levocetirizine 5mg (price 35)
        (1, 11, 21.70, "2028-03-31", 5),
        (2, 11, 25.20, "2028-07-31", 2),
        (4, 11, 24.50, "2028-11-30", 3),

        # 12 Montelukast 10mg (price 90)
        (1, 12, 56.70, "2028-06-30", 4),
        (3, 12, 73.80, "2028-12-31", 1),

        # 13 Ondansetron 4mg (price 40)
        (2, 13, 28.80, "2028-02-29", 3),
        (4, 13, 27.60, "2028-08-31", 2),

        # 14 Losartan 50mg (price 60)
        (1, 14, 38.40, "2028-04-30", 5),
        (2, 14, 43.80, "2028-09-30", 2),
        (3, 14, 49.20, "2028-12-31", 1),

        # 15 Atorvastatin 10mg (price 85)
        (3, 15, 69.70, "2028-07-31", 2),
        (4, 15, 60.35, "2028-10-31", 3),
    ]

    # INSERT OR IGNORE respects the UNIQUE constraint, so re-running is safe
    cursor.executemany("""
        INSERT OR IGNORE INTO vendor_medicines
        (vendor_id, medicine_id, unit_cost, expiry_date, lead_time_days)
        VALUES (?, ?, ?, ?, ?)
    """, vendor_data)

    connection.commit()

    cursor.execute("SELECT COUNT(*) FROM vendor_medicines")
    print(f"vendor_medicines now has {cursor.fetchone()[0]} rows.")

    connection.close()


if __name__ == "__main__":
    main()