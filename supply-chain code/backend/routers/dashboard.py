from fastapi import APIRouter, Depends, HTTPException, Query

from backend.database import get_db, get_store_ids
from backend.security import require_roles


router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def dashboard_summary(
    store_id: int | None = Query(default=None, gt=0),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE", "WAREHOUSE")),
):
    role = user["role"]
    store_scope = user["store_id"] if role == "STORE" else store_id
    if role == "STORE" and store_id is not None and store_id != store_scope:
        raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
    if role == "WAREHOUSE":
        if store_id is not None:
            raise HTTPException(status_code=403, detail="Store data is not available to this role.")
        inventory_units = connection.execute(
            "SELECT COALESCE(SUM(quantity), 0) AS quantity FROM inventory WHERE store_id = 0"
        ).fetchone()["quantity"]
        inventory_lines = connection.execute(
            "SELECT COUNT(DISTINCT medicine_id) AS count FROM inventory WHERE store_id = 0"
        ).fetchone()["count"]
        return {
            "role": role,
            "warehouse_id": 0,
            "inventory_units": float(inventory_units),
            "inventory_lines": int(inventory_lines),
            "refill_jobs": _job_counts(connection, None),
        }

    sales_filter = " WHERE store_id = ?" if store_scope is not None else ""
    sales_params = (store_scope,) if store_scope is not None else ()
    sales = connection.execute(
        f"""
        SELECT COUNT(*) AS count, COALESCE(SUM(total_cost), 0) AS revenue,
               COALESCE(SUM(quantity), 0) AS quantity
        FROM sales{sales_filter}
        """,
        sales_params,
    ).fetchone()
    inventory = connection.execute(
        """
        SELECT COALESCE(SUM(quantity), 0) AS quantity,
               COUNT(DISTINCT medicine_id) AS lines
        FROM inventory WHERE store_id = ?
        """,
        (store_scope,) if store_scope is not None else (0,),
    ).fetchone() if store_scope is not None else None

    result = {
        "role": role,
        "medicine_count": int(connection.execute("SELECT COUNT(*) FROM medicines").fetchone()[0]),
        "sales_count": int(sales["count"]),
        "sales_revenue": float(sales["revenue"]),
        "units_sold": float(sales["quantity"]),
        "refill_jobs": _job_counts(connection, store_scope),
    }
    if role == "MANAGER":
        result["store_count"] = len(get_store_ids(connection))
        result["warehouse_inventory_units"] = float(
            connection.execute(
                "SELECT COALESCE(SUM(quantity), 0) FROM inventory WHERE store_id = 0"
            ).fetchone()[0]
        )
    else:
        result["store_id"] = int(store_scope)
        result["inventory_units"] = float(inventory["quantity"])
        result["inventory_lines"] = int(inventory["lines"])
    return result


@router.get("/sales-trend")
def sales_trend(
    days: int = Query(default=7, ge=1, le=366),
    store_id: int | None = Query(default=None, gt=0),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    store_scope = user["store_id"] if user["role"] == "STORE" else None
    if user["role"] == "STORE":
        if store_id is not None and store_id != store_scope:
            raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
    else:
        store_scope = store_id
    where = "DATE(sale_date) >= DATE('now', ?)"
    parameters: list[object] = [f"-{days - 1} days"]
    if store_scope is not None:
        where += " AND store_id = ?"
        parameters.append(store_scope)
    rows = connection.execute(
        f"""
        SELECT DATE(sale_date) AS day, COUNT(*) AS orders,
               COALESCE(SUM(total_cost), 0) AS revenue,
               COALESCE(SUM(quantity), 0) AS units
        FROM sales WHERE {where}
        GROUP BY DATE(sale_date) ORDER BY day
        """,
        parameters,
    ).fetchall()
    return [
        {
            "day": row["day"],
            "orders": int(row["orders"]),
            "revenue": float(row["revenue"]),
            "units": float(row["units"]),
        }
        for row in rows
    ]


@router.get("/store-sales")
def store_sales_summary(
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    rows = connection.execute(
        """
        SELECT store_id, COUNT(*) AS sales_count, COALESCE(SUM(total_cost), 0) AS revenue,
               COALESCE(SUM(quantity), 0) AS units_sold
        FROM sales WHERE store_id > 0 GROUP BY store_id ORDER BY store_id
        """
    ).fetchall()
    return [
        {
            "store_id": int(row["store_id"]),
            "store_name": _store_name(connection, row["store_id"]),
            "revenue": float(row["revenue"]),
            "sales_count": int(row["sales_count"]),
            "units_sold": float(row["units_sold"]),
        }
        for row in rows
    ]


@router.get("/reports")
def reports_summary(
    days: int = Query(default=30, ge=1, le=366),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    store_scope = user["store_id"] if user["role"] == "STORE" else None
    cutoff = f"-{days - 1} days"
    sales_filter = "DATE(sale_date) >= DATE('now', ?)"
    sales_parameters: list[object] = [cutoff]
    if store_scope is not None:
        sales_filter += " AND store_id = ?"
        sales_parameters.append(store_scope)

    sales = connection.execute(
        f"""
        SELECT COUNT(*) AS count, COALESCE(SUM(total_cost), 0) AS revenue,
               COALESCE(SUM(quantity), 0) AS units
        FROM sales WHERE {sales_filter}
        """,
        sales_parameters,
    ).fetchone()
    monthly_sales = connection.execute(
        f"""
        SELECT strftime('%Y-%m', sale_date) AS month,
               COALESCE(SUM(total_cost), 0) AS revenue
        FROM sales WHERE {sales_filter}
        GROUP BY strftime('%Y-%m', sale_date)
        ORDER BY month
        """,
        sales_parameters,
    ).fetchall()

    refill_filter = "DATE(created_at) >= DATE('now', ?)"
    refill_parameters: list[object] = [cutoff]
    if store_scope is not None:
        refill_filter += " AND store_id = ?"
        refill_parameters.append(store_scope)
    refill_counts = {
        row["status"]: int(row["count"])
        for row in connection.execute(
            f"""
            SELECT status, COUNT(*) AS count
            FROM refill_jobs WHERE {refill_filter}
            GROUP BY status
            """,
            refill_parameters,
        )
    }

    result = {
        "days": days,
        "sales": {
            "count": int(sales["count"]),
            "revenue": float(sales["revenue"]),
            "units": float(sales["units"]),
        },
        "refills": {
            "count": sum(refill_counts.values()),
            "success": refill_counts.get("done", 0),
            "failed": refill_counts.get("failed", 0),
        },
        "monthly_sales": [
            {"month": row["month"], "revenue": float(row["revenue"])}
            for row in monthly_sales
        ],
    }
    if user["role"] == "MANAGER":
        store_rows = connection.execute(
            f"""
            SELECT store_id, COUNT(*) AS sales_count,
                   COALESCE(SUM(total_cost), 0) AS revenue,
                   COALESCE(SUM(quantity), 0) AS units_sold
            FROM sales WHERE {sales_filter} AND store_id > 0
            GROUP BY store_id ORDER BY store_id
            """,
            sales_parameters,
        ).fetchall()
        result["store_sales"] = [
            {
                "store_id": int(row["store_id"]),
                "store_name": _store_name(connection, row["store_id"]),
                "revenue": float(row["revenue"]),
                "sales_count": int(row["sales_count"]),
                "units_sold": float(row["units_sold"]),
            }
            for row in store_rows
        ]
    return result


def _job_counts(connection, store_id):
    query = "SELECT status, COUNT(*) AS count FROM refill_jobs"
    params: tuple[object, ...] = ()
    if store_id is not None:
        query += " WHERE store_id = ?"
        params = (store_id,)
    query += " GROUP BY status"
    counts = {row["status"]: int(row["count"]) for row in connection.execute(query, params)}
    return {
        "pending": counts.get("pending", 0),
        "in_progress": counts.get("in_progress", 0),
        "success": counts.get("done", 0),
        "failed": counts.get("failed", 0),
    }


def _store_name(connection, store_id):
    row = connection.execute(
        "SELECT name FROM store_metadata WHERE store_id = ?", (store_id,)
    ).fetchone()
    return row["name"] if row and row["name"] else f"Store #{store_id}"
