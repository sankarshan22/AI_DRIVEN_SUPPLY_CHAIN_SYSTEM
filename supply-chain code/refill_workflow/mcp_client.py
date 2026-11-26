import logging
from datetime import datetime, timedelta
from typing import Any, Dict

from db import get_connection


logger = logging.getLogger(__name__)


def get_mcp_data(job_id: int, store_id: int, medicine_id: int) -> Dict[str, Any]:
    """
    Job-aware MCP integration adapter.

    It exposes the existing MCP data domains (store sales, store inventory,
    warehouse inventory, and medicine metadata) for the supplied job.
    """
    with get_connection() as conn:
        medicine = conn.execute(
            """
            SELECT medicine_id, medicine_name, tablets_per_strip, unit_price
            FROM medicines WHERE medicine_id = ?
            """,
            (medicine_id,),
        ).fetchone()

        store_inventory_rows = conn.execute(
            """
            SELECT inventory_id, quantity, expiry_date, batch_id
            FROM inventory
            WHERE store_id = ? AND medicine_id = ? AND quantity > 0
            ORDER BY expiry_date ASC
            """,
            (store_id, medicine_id),
        ).fetchall()

        warehouse_inventory_rows = conn.execute(
            """
            SELECT inventory_id, quantity, expiry_date, batch_id
            FROM inventory
            WHERE store_id = 0 AND medicine_id = ? AND quantity > 0
            ORDER BY expiry_date ASC
            """,
            (medicine_id,),
        ).fetchall()

        sales_row = conn.execute(
            """
            SELECT COALESCE(SUM(quantity), 0) AS total_quantity
            FROM sales
            WHERE store_id = ? AND medicine_id = ?
              AND sale_date >= datetime('now', '-7 days')
            """,
            (store_id, medicine_id),
        ).fetchone()

        job_row = conn.execute(
            """
            SELECT job_id, store_id, medicine_id, quantity, status, created_at
            FROM refill_jobs WHERE job_id = ?
            """,
            (job_id,),
        ).fetchone()

    return {
        "job": dict(job_row) if job_row else None,
        "medicine": dict(medicine) if medicine else None,
        "store_sales": {
            "period_days": 7,
            "total_quantity_sold": float(sales_row["total_quantity"]) if sales_row else None,
        },
        "store_inventory": {
            "available_quantity": sum(float(r["quantity"]) for r in store_inventory_rows),
            "batches": [dict(r) for r in store_inventory_rows],
        },
        "warehouse_inventory": {
            "available_quantity": sum(float(r["quantity"]) for r in warehouse_inventory_rows),
            "batches": [dict(r) for r in warehouse_inventory_rows],
        },
    }
