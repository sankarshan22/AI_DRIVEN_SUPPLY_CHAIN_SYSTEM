import sqlite3

connection = sqlite3.connect("pharmacy_inventory.db")
cursor = connection.cursor()

medicine_data = [
    (1, "Paracetamol 500mg", 10, 20.00),
    (2, "Amoxicillin 500mg", 10, 80.00),
    (3, "Ibuprofen 400mg", 10, 40.00),
    (4, "Azithromycin 500mg", 10, 100.00),
    (5, "Cetirizine 10mg", 10, 30.00)
]

cursor.executemany("""
INSERT INTO medicines (
    medicine_id,
    medicine_name,
    tablets_per_strip,
    unit_price
)
VALUES (?, ?, ?, ?)
""", medicine_data)

connection.commit()

print(f"{len(medicine_data)} medicines inserted successfully.")

connection.close()