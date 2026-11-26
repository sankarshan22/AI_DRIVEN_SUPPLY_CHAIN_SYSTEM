from fastapi import APIRouter, Depends, HTTPException, Query

from backend.database import get_db, get_store_ids
from backend.security import (
    authorize_store_scope,
    authorize_warehouse_scope,
    require_roles,
)


router = APIRouter(tags=["inventory"])
NEAR_EXPIRY_DAYS = 21


@router.get("/near-expiry")
def near_expiry_inventory(
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE", "WAREHOUSE")),
):
    if user["role"] == "STORE":
        store_id = authorize_store_scope(user, int(user["store_id"]))
        return get_near_expiry_batches(connection, store_id)
    if user["role"] == "WAREHOUSE":
        authorize_warehouse_scope(user, int(user["warehouse_id"]))
        return get_near_expiry_batches(connection, 0)
    return get_near_expiry_batches(connection)


@router.delete("/near-expiry/{inventory_id}", status_code=204)
def remove_near_expiry_batch(
    inventory_id: int,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE", "WAREHOUSE")),
):
    batch = connection.execute(
        "SELECT inventory_id, store_id FROM inventory WHERE inventory_id = ?",
        (inventory_id,),
    ).fetchone()
    if batch is None:
        raise HTTPException(status_code=404, detail="Inventory batch not found.")

    store_id = int(batch["store_id"])
    if user["role"] == "STORE":
        authorize_store_scope(user, store_id)
    elif user["role"] == "WAREHOUSE":
        authorize_warehouse_scope(user, store_id)

    delete_query = """
        DELETE FROM inventory
        WHERE inventory_id = ?
          AND quantity > 0
          AND date(expiry_date) >= date('now')
          AND date(expiry_date) <= date('now', ?)
    """
    delete_parameters: list[object] = [
        inventory_id,
        f"+{NEAR_EXPIRY_DAYS} days",
    ]
    if user["role"] == "STORE":
        delete_query += " AND store_id = ?"
        delete_parameters.append(store_id)
    elif user["role"] == "WAREHOUSE":
        delete_query += " AND store_id = 0"
    cursor = connection.execute(delete_query, delete_parameters)
    if cursor.rowcount != 1:
        raise HTTPException(
            status_code=409,
            detail="This batch is no longer eligible for near-expiry removal.",
        )
    connection.commit()


def get_near_expiry_batches(
    connection, store_id: int | None = None, days: int = NEAR_EXPIRY_DAYS
) -> list[dict]:
    if days < 0:
        raise ValueError("days must be non-negative.")
    query = """
        SELECT i.inventory_id, i.store_id, i.medicine_id, m.medicine_name,
               i.quantity, i.batch_id, i.expiry_date,
               CASE WHEN i.store_id = 0 THEN 'Warehouse'
                    ELSE 'Store #' || i.store_id END AS location_name
        FROM inventory i
        JOIN medicines m ON m.medicine_id = i.medicine_id
        WHERE i.quantity > 0
          AND date(i.expiry_date) >= date('now')
          AND date(i.expiry_date) <= date('now', ?)
    """
    parameters: list[object] = [f"+{days} days"]
    if store_id is not None:
        query += " AND i.store_id = ?"
        parameters.append(store_id)
    query += " ORDER BY date(i.expiry_date), i.inventory_id"
    return [
        {
            "inventory_id": int(row["inventory_id"]),
            "store_id": int(row["store_id"]),
            "medicine_id": int(row["medicine_id"]),
            "medicine_name": row["medicine_name"],
            "quantity": float(row["quantity"]),
            "batch_id": row["batch_id"],
            "expiry_date": row["expiry_date"],
            "location_name": row["location_name"],
        }
        for row in connection.execute(query, parameters).fetchall()
    ]


@router.get("/stores/{store_id}/inventory")
def store_inventory(
    store_id: int,
    search: str | None = Query(default=None, max_length=200),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    permitted_store = authorize_store_scope(user, store_id)
    if permitted_store not in get_store_ids(connection):
        raise HTTPException(status_code=404, detail="Store not found.")
    query = """
        SELECT m.medicine_id, m.medicine_name, m.tablets_per_strip, m.unit_price,
               COALESCE(SUM(i.quantity), 0) AS quantity,
               MIN(CASE WHEN date(i.expiry_date) >= date('now') THEN i.expiry_date END)
                   AS next_expiry_date
        FROM medicines m
        LEFT JOIN inventory i
            ON i.medicine_id = m.medicine_id AND i.store_id = ?
    """
    parameters: list[object] = [permitted_store]
    if search:
        query += " WHERE m.medicine_name LIKE ?"
        parameters.append(f"%{search.strip()}%")
    query += " GROUP BY m.medicine_id ORDER BY m.medicine_name"
    return [_inventory_record(row) for row in connection.execute(query, parameters).fetchall()]


@router.get("/warehouses/inventory")
def default_warehouse_inventory(
    search: str | None = Query(default=None, max_length=200),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "WAREHOUSE")),
):
    return _warehouse_inventory(connection, search)


@router.get("/warehouses/{warehouse_id}/inventory")
def warehouse_inventory(
    warehouse_id: int,
    search: str | None = Query(default=None, max_length=200),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "WAREHOUSE")),
):
    authorize_warehouse_scope(user, warehouse_id)
    return _warehouse_inventory(connection, search)


def _warehouse_inventory(connection, search):
    query = """
        SELECT m.medicine_id, m.medicine_name, m.tablets_per_strip, m.unit_price,
               COALESCE(SUM(i.quantity), 0) AS quantity,
               MIN(CASE WHEN date(i.expiry_date) >= date('now') THEN i.expiry_date END)
                   AS next_expiry_date
        FROM medicines m
        LEFT JOIN inventory i
            ON i.medicine_id = m.medicine_id AND i.store_id = 0
    """
    parameters: list[object] = []
    if search:
        query += " WHERE m.medicine_name LIKE ?"
        parameters.append(f"%{search.strip()}%")
    query += " GROUP BY m.medicine_id ORDER BY m.medicine_name"
    return [_inventory_record(row) for row in connection.execute(query, parameters).fetchall()]


def _inventory_record(row):
    quantity = float(row["quantity"] or 0)
    return {
        "id": int(row["medicine_id"]),
        "medicine_id": int(row["medicine_id"]),
        "medicine_name": row["medicine_name"],
        "tablets_per_strip": int(row["tablets_per_strip"]),
        "unit_price": float(row["unit_price"]),
        "quantity": quantity,
        "status": "IN_STOCK" if quantity > 0 else "OUT_OF_STOCK",
        "expiry_date": row["next_expiry_date"],
    }
