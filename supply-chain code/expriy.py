from backend.routers.inventory import get_near_expiry_batches
from db import get_connection

def get_expiring_inventory(days: int = 21) -> list[dict]:
    conn = get_connection()
    try:
        return get_near_expiry_batches(conn, days=days)
    finally:
        conn.close()


def main():
    expiring_inventory = get_expiring_inventory(21)
    if not expiring_inventory:
        print("No medicines are expiring within 21 days.")
        return

    print("Medicines expiring within 21 days:\n")
    for item in expiring_inventory:
        print("Inventory ID:", item["inventory_id"])
        print("Location:", item["location_name"])
        print("Medicine ID:", item["medicine_id"])
        print("Medicine Name:", item["medicine_name"])
        print("Batch ID:", item["batch_id"])
        print("Quantity:", item["quantity"])
        print("Expiry Date:", item["expiry_date"])
        print("-" * 40)


if __name__ == "__main__":
    main()