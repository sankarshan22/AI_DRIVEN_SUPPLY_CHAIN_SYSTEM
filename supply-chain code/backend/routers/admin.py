import sqlite3

from fastapi import APIRouter, Depends, HTTPException

from backend.database import get_db, get_store_ids
from backend.schemas import StoreUpdate, UserCreate, UserUpdate
from backend.security import hash_password, require_roles


router = APIRouter(tags=["administration"])


@router.get("/stores")
def list_stores(
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    return [_store_record(connection, store_id) for store_id in get_store_ids(connection)]


@router.get("/stores/{store_id}")
def get_store(
    store_id: int,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    if user["role"] == "STORE" and user["store_id"] != store_id:
        raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
    if store_id not in get_store_ids(connection):
        raise HTTPException(status_code=404, detail="Store not found.")
    return _store_record(connection, store_id)


@router.put("/stores/{store_id}")
def update_store(
    store_id: int,
    data: StoreUpdate,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    if store_id not in get_store_ids(connection):
        raise HTTPException(status_code=404, detail="Store not found.")
    connection.execute(
        """
        INSERT INTO store_metadata (store_id, name, address, phone, manager_name, updated_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(store_id) DO UPDATE SET
            name = excluded.name,
            address = excluded.address,
            phone = excluded.phone,
            manager_name = excluded.manager_name,
            updated_at = CURRENT_TIMESTAMP
        """,
        (store_id, data.name.strip(), data.address.strip(), data.phone.strip(), data.manager_name.strip()),
    )
    connection.commit()
    return _store_record(connection, store_id)


@router.get("/users")
def list_users(connection=Depends(get_db), user=Depends(require_roles("MANAGER"))):
    rows = connection.execute(
        """
        SELECT user_id, username, name, email, role, store_id, warehouse_id, status, created_at
        FROM app_users ORDER BY user_id
        """
    ).fetchall()
    return [_user_record(connection, row) for row in rows]


@router.post("/users", status_code=201)
def create_user(
    data: UserCreate,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    _validate_user_scope(connection, data.role, data.store_id, data.warehouse_id)
    try:
        cursor = connection.execute(
            """
            INSERT INTO app_users
                (username, name, email, role, store_id, warehouse_id, password_hash, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                data.username.strip(),
                data.name.strip(),
                str(data.email).strip(),
                data.role,
                data.store_id,
                data.warehouse_id,
                hash_password(data.password),
                data.status,
            ),
        )
        connection.commit()
    except sqlite3.IntegrityError as exc:
        connection.rollback()
        raise HTTPException(status_code=409, detail="Username or email is already in use.") from exc
    row = connection.execute(
        """
        SELECT user_id, username, name, email, role, store_id, warehouse_id, status, created_at
        FROM app_users WHERE user_id = ?
        """,
        (cursor.lastrowid,),
    ).fetchone()
    return _user_record(connection, row)


@router.put("/users/{user_id}")
def update_user(
    user_id: int,
    data: UserUpdate,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    current = connection.execute(
        "SELECT user_id FROM app_users WHERE user_id = ?", (user_id,)
    ).fetchone()
    if current is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if user_id == user["user_id"] and data.status == "INACTIVE":
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")
    _validate_user_scope(connection, data.role, data.store_id, data.warehouse_id)
    try:
        connection.execute(
            """
            UPDATE app_users
            SET name = ?, email = ?, role = ?, store_id = ?, warehouse_id = ?,
                status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
            """,
            (
                data.name.strip(),
                str(data.email).strip(),
                data.role,
                data.store_id,
                data.warehouse_id,
                data.status,
                user_id,
            ),
        )
        connection.commit()
    except sqlite3.IntegrityError as exc:
        connection.rollback()
        raise HTTPException(status_code=409, detail="Email is already in use.") from exc
    row = connection.execute(
        """
        SELECT user_id, username, name, email, role, store_id, warehouse_id, status, created_at
        FROM app_users WHERE user_id = ?
        """,
        (user_id,),
    ).fetchone()
    return _user_record(connection, row)


@router.patch("/users/{user_id}/status")
def toggle_user_status(
    user_id: int,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    row = connection.execute(
        "SELECT status FROM app_users WHERE user_id = ?", (user_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if user_id == user["user_id"]:
        raise HTTPException(status_code=400, detail="You cannot change your own account status.")
    next_status = "INACTIVE" if row["status"] == "ACTIVE" else "ACTIVE"
    connection.execute(
        "UPDATE app_users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?",
        (next_status, user_id),
    )
    connection.commit()
    updated = connection.execute(
        """
        SELECT user_id, username, name, email, role, store_id, warehouse_id, status, created_at
        FROM app_users WHERE user_id = ?
        """,
        (user_id,),
    ).fetchone()
    return _user_record(connection, updated)


def _validate_user_scope(connection, role, store_id, warehouse_id):
    if role == "STORE" and store_id not in get_store_ids(connection):
        raise HTTPException(status_code=422, detail="The assigned store does not exist in inventory or sales data.")
    if role == "WAREHOUSE" and warehouse_id != 0:
        raise HTTPException(status_code=422, detail="Only warehouse inventory location 0 exists.")


def _store_record(connection, store_id):
    row = connection.execute(
        "SELECT name, address, phone, manager_name FROM store_metadata WHERE store_id = ?",
        (store_id,),
    ).fetchone()
    return {
        "id": store_id,
        "code": f"S{store_id}",
        "name": row["name"] if row and row["name"] else f"Store #{store_id}",
        "address": row["address"] if row else "",
        "phone": row["phone"] if row else "",
        "manager_name": row["manager_name"] if row else "",
    }


def _user_record(connection, row):
    result = dict(row)
    result["id"] = result.pop("user_id")
    if result["store_id"] is not None:
        result["store_name"] = _store_record(connection, result["store_id"])["name"]
    else:
        result["store_name"] = None
    result["warehouse_name"] = (
        "Warehouse (inventory location 0)" if result["warehouse_id"] == 0 else None
    )
    return result
