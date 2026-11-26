import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "pharmacy_inventory.db"


def get_order_details(job_id: int) -> dict:
    """Fetch medicine and order details for a specific refill job."""

    query = """
        SELECT
            r.job_id,
            r.store_id,
            r.medicine_id,
            r.quantity,
            r.status,
            s.sale_id,
            s.sale_date
        FROM refill_jobs r
        LEFT JOIN sales s
            ON s.store_id = r.store_id
            AND s.medicine_id = r.medicine_id
        WHERE r.job_id = ?
    """

    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(query, (job_id,)).fetchone()

    if row is None:
        return {"success": False, "message": f"No refill job found for job_id {job_id}"}

    return {"success": True, "job": dict(row)}


def get_medicine_id(job_id: int) -> dict:
    """Fetch medicine ID for a specific refill job."""

    result = get_order_details(job_id)

    if not result.get("success"):
        return result

    return {"success": True, "medicine_id": result["job"]["medicine_id"]}


if __name__ == "__main__":
    medicine_data = get_order_details(1)
    print("Medicine Details:", medicine_data)

# import sqlite3
# from pathlib import Path

# DB_PATH = Path(__file__).resolve().parent.parent / "pharmacy_inventory.db"


# def get_last_order_details() -> dict:
#     """Fetch the latest sale details from the existing database."""

#     query = """
#         SELECT sale_id, store_id, medicine_id, quantity, sale_date
#         FROM sales
#         ORDER BY sale_date DESC, sale_id DESC
#         LIMIT 1
#     """

#     with sqlite3.connect(DB_PATH) as conn:
#         conn.row_factory = sqlite3.Row
#         row = conn.execute(query).fetchone()

#     if row is None:
#         return {
#             "success": False,
#             "message": "No sales found."
#         }

#     return {
#         "success": True,
#         "sale": dict(row)
#     }


# def get_last_medicine_id() -> dict:
#     """Fetch the medicine ID from the latest sale."""

#     order_result = get_last_order_details()

#     if not order_result.get("success"):
#         return order_result

#     return {
#         "success": True,
#         "medicine_id": order_result["sale"]["medicine_id"]
#     }


# medicine_data = get_last_order_details()

# print("Medicine Details:", medicine_data)
