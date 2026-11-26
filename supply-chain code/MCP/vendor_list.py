import sqlite3
from pathlib import Path

from fastmcp import FastMCP

from last_order_service import get_last_medicine_id

DB_PATH = Path(__file__).resolve().parent.parent / "pharmacy_inventory.db"


def register_vendor_tools(mcp: FastMCP) -> None:

    @mcp.tool()
    def get_vendors_for_medicine() -> dict:
        """Get the vendors for the medicine in the latest sale."""

        medicine_result = get_last_medicine_id()

        if not medicine_result.get("success"):
            return medicine_result

        medicine_id = medicine_result["medicine_id"]

        query = """
            SELECT *
            FROM vendor_medicines
            WHERE medicine_id = ?
            ORDER BY vendor_id, vendor_medicine_id
        """

        with sqlite3.connect(DB_PATH) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(query, (medicine_id,)).fetchall()

        vendor_medicines = [dict(row) for row in rows]

        return {
            "success": bool(vendor_medicines),
            "medicine_id": medicine_id,
            "vendor_medicines": vendor_medicines,
            "message": (
                None
                if vendor_medicines
                else "No vendor medicines found for medicine."
            )
        }
