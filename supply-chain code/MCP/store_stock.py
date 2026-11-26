
import sqlite3
from pathlib import Path
from fastmcp import FastMCP

from last_order_service import get_last_order_details

DB_PATH = Path(__file__).resolve().parent.parent / "pharmacy_inventory.db"


def register_inventory_tools(mcp: FastMCP) -> None:

    @mcp.tool()
    def get_current_stock_store() -> dict:
        """Get store stock for the medicine in the latest sale."""

        sale_result = get_last_order_details()

        if not sale_result.get("success"):
            return sale_result

        sale = sale_result["sale"]

        # Separate SQL query for store inventory
        query = """
            SELECT store_id, medicine_id, quantity
            FROM inventory
            WHERE store_id = ? AND medicine_id = ?
        """

        with sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute(
                query,
                (sale["store_id"], sale["medicine_id"])
            ).fetchone()

        return {
            "success": row is not None,
            "sale": sale,
            "store_inventory": dict(row) if row else None,
            "message": None if row else "Store inventory not found."
        }

    @mcp.tool()
    def get_current_stock_warehouse() -> dict:
        """Get warehouse stock for the medicine in the latest sale."""

        sale_result = get_last_order_details()

        if not sale_result.get("success"):
            return sale_result

        sale = sale_result["sale"]

        # Separate SQL query for warehouse inventory
        query = """
            SELECT store_id, medicine_id, quantity
            FROM inventory
            WHERE store_id = 0 AND medicine_id = ?
        """

        with sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute(
                query,
                (sale["medicine_id"],)
            ).fetchone()

        return {
            "success": row is not None,
            "sale": sale,
            "warehouse_inventory": dict(row) if row else None,
            "message": None if row else "Warehouse inventory not found."
        }
