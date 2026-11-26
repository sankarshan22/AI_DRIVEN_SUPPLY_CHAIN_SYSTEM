import sqlite3
from pathlib import Path

from fastmcp import FastMCP

from last_order_service import get_last_order_details


DB_PATH = Path(__file__).resolve().parent.parent / "pharmacy_inventory.db"


def register_sales_tool(mcp: FastMCP) -> None:

    @mcp.tool()
    def get_last_7_days_store_sales() -> dict:
        """Get the total quantity sold for the latest order's store and medicine during the last seven days."""

        order_result = get_last_order_details()

        if not order_result.get("success"):
            return order_result

        order = order_result["sale"]
        medicine_id = order["medicine_id"]
        store_id = order["store_id"]

        query = """
            SELECT medicine_id, store_id, COALESCE(SUM(quantity), 0) AS total_quantity_sold
            FROM sales
            WHERE medicine_id = ?
              AND store_id = ?
              AND sale_date >= datetime('now', '-7 days')
            GROUP BY medicine_id, store_id
        """

        with sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute(query, (medicine_id, store_id)).fetchone()

        return {
            "success": True,
            "medicine_id": medicine_id,
            "store_id": store_id,
            "total_quantity_sold": (
                row["total_quantity_sold"] if row else 0
            ),
            "period_days": 7,
        }
