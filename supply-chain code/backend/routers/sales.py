import csv
from io import StringIO
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from backend.database import get_db
from backend.schemas import SaleCreate
from backend.security import authorize_store_scope, require_roles


router = APIRouter(prefix="/sales", tags=["sales"])


@router.get("")
def list_sales(
    response: Response,
    store_id: int | None = Query(default=None, gt=0),
    date: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    search: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    where_clause, parameters = _sales_filters(user, store_id, date, search)
    count = connection.execute(
        f"""
        SELECT COUNT(*)
        FROM sales s
        JOIN medicines m ON m.medicine_id = s.medicine_id
        LEFT JOIN store_metadata sm ON sm.store_id = s.store_id
        {where_clause}
        """,
        parameters,
    ).fetchone()[0]
    response.headers["X-Total-Count"] = str(count)
    response.headers["X-Limit"] = str(limit)
    response.headers["X-Offset"] = str(offset)
    query = f"""
        SELECT s.sale_id, s.store_id, s.medicine_id, s.quantity, s.unit_price,
               s.total_cost, s.sale_date, m.medicine_name, sm.name AS store_name
        FROM sales s
        JOIN medicines m ON m.medicine_id = s.medicine_id
        LEFT JOIN store_metadata sm ON sm.store_id = s.store_id
        {where_clause}
        ORDER BY s.sale_date DESC, s.sale_id DESC
        LIMIT ? OFFSET ?
    """
    rows = connection.execute(query, [*parameters, limit, offset]).fetchall()
    return [
        {
            "id": int(row["sale_id"]),
            "store_id": int(row["store_id"]),
            "store_name": row["store_name"] or f"Store #{row['store_id']}",
            "medicine_id": int(row["medicine_id"]),
            "medicine_name": row["medicine_name"],
            "quantity": float(row["quantity"]),
            "unit_price": float(row["unit_price"]),
            "total_amount": float(row["total_cost"]),
            "sale_date": row["sale_date"],
        }
        for row in rows
    ]


@router.get("/export")
def export_sales(
    store_id: int | None = Query(default=None, gt=0),
    date: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    search: str | None = Query(default=None, max_length=100),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    where_clause, parameters = _sales_filters(user, store_id, date, search)
    rows = connection.execute(
        f"""
        SELECT s.sale_id, s.store_id, s.medicine_id, s.quantity, s.unit_price,
               s.total_cost, s.sale_date, m.medicine_name, sm.name AS store_name
        FROM sales s
        JOIN medicines m ON m.medicine_id = s.medicine_id
        LEFT JOIN store_metadata sm ON sm.store_id = s.store_id
        {where_clause}
        ORDER BY s.sale_date DESC, s.sale_id DESC
        """,
        parameters,
    )
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(["Sale ID", "Store", "Medicine", "Quantity", "Unit Price", "Total Amount", "Date"])
    for row in rows:
        writer.writerow(
            [
                row["sale_id"],
                row["store_name"] or f"Store #{row['store_id']}",
                row["medicine_name"],
                row["quantity"],
                row["unit_price"],
                row["total_cost"],
                row["sale_date"],
            ]
        )
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=pharmacy-sales.csv"},
    )


@router.post("", status_code=201)
def create_sale(
    data: SaleCreate,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    if user["role"] == "STORE":
        store_id = int(user["store_id"])
        if data.store_id is not None:
            authorize_store_scope(user, data.store_id)
    else:
        if data.store_id is None:
            raise HTTPException(status_code=422, detail="A manager must select a store.")
        store_id = data.store_id

    created_sales = []
    created_jobs = []
    try:
        connection.execute("BEGIN IMMEDIATE")
        for item in data.items:
            medicine = connection.execute(
                """
                SELECT medicine_id, medicine_name, unit_price
                FROM medicines WHERE medicine_id = ?
                """,
                (item.medicine_id,),
            ).fetchone()
            if medicine is None:
                raise HTTPException(status_code=404, detail=f"Medicine {item.medicine_id} not found.")

            batches = connection.execute(
                """
                SELECT inventory_id, quantity
                FROM inventory
                WHERE store_id = ? AND medicine_id = ? AND quantity > 0
                ORDER BY expiry_date ASC, inventory_id ASC
                """,
                (store_id, item.medicine_id),
            ).fetchall()
            available = sum(float(batch["quantity"]) for batch in batches)
            if available < item.quantity:
                raise HTTPException(
                    status_code=400,
                    detail={
                        "message": f"Insufficient stock for {medicine['medicine_name']}.",
                        "available_quantity": available,
                    },
                )

            remaining = item.quantity
            for batch in batches:
                batch_quantity = float(batch["quantity"])
                deduction = min(batch_quantity, remaining)
                connection.execute(
                    "UPDATE inventory SET quantity = quantity - ? WHERE inventory_id = ?",
                    (deduction, batch["inventory_id"]),
                )
                remaining -= deduction
                if remaining <= 0:
                    break

            sale_date = datetime.now(ZoneInfo("Asia/Kolkata")).strftime("%Y-%m-%d %H:%M:%S")
            unit_price = float(medicine["unit_price"])
            total_cost = round(unit_price * item.quantity, 2)
            sale_cursor = connection.execute(
                """
                INSERT INTO sales (store_id, medicine_id, quantity, unit_price, total_cost, sale_date)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (store_id, item.medicine_id, item.quantity, unit_price, total_cost, sale_date),
            )
            job_cursor = connection.execute(
                "INSERT INTO refill_jobs (store_id, medicine_id, quantity) VALUES (?, ?, ?)",
                (store_id, item.medicine_id, item.quantity),
            )
            created_sales.append(
                {
                    "id": int(sale_cursor.lastrowid),
                    "store_id": store_id,
                    "medicine_id": int(item.medicine_id),
                    "medicine_name": medicine["medicine_name"],
                    "quantity": item.quantity,
                    "unit_price": unit_price,
                    "total_amount": total_cost,
                    "sale_date": sale_date,
                }
            )
            created_jobs.append(
                {
                    "id": int(job_cursor.lastrowid),
                    "store_id": store_id,
                    "medicine_id": int(item.medicine_id),
                    "medicine_name": medicine["medicine_name"],
                    "quantity_sold": item.quantity,
                    "status": "pending",
                }
            )
        connection.commit()
    except HTTPException:
        connection.rollback()
        raise
    except Exception:
        connection.rollback()
        raise

    return {"success": True, "sales": created_sales, "jobs": created_jobs}


def _sales_filters(user, store_id, date, search):
    scope_store_id = user["store_id"] if user["role"] == "STORE" else store_id
    if user["role"] == "STORE" and store_id is not None:
        authorize_store_scope(user, store_id)
    filters = []
    parameters: list[object] = []
    if scope_store_id is not None:
        filters.append("s.store_id = ?")
        parameters.append(scope_store_id)
    if date:
        filters.append("DATE(s.sale_date) = ?")
        parameters.append(date)
    if search:
        filters.append(
            "(CAST(s.sale_id AS TEXT) LIKE ? OR m.medicine_name LIKE ? "
            "OR COALESCE(sm.name, 'Store #' || s.store_id) LIKE ?)"
        )
        search_pattern = f"%{search}%"
        parameters.extend((search_pattern, search_pattern, search_pattern))
    where_clause = f"WHERE {' AND '.join(filters)}" if filters else ""
    return where_clause, parameters
