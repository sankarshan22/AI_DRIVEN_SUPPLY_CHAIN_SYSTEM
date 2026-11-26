from fastapi import APIRouter, Depends, HTTPException

from backend.database import get_db
from backend.schemas import LoginRequest, PasswordChangeRequest
from backend.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)


router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post("/login")
def login(data: LoginRequest, connection=Depends(get_db)):
    user = connection.execute(
        "SELECT * FROM app_users WHERE username = ? COLLATE NOCASE",
        (data.username.strip(),),
    ).fetchone()
    if (
        user is None
        or user["status"] != "ACTIVE"
        or not verify_password(data.password, user["password_hash"])
    ):
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    return {
        "access_token": create_access_token(int(user["user_id"])),
        "token_type": "bearer",
        "expires_in": 8 * 60 * 60,
        "id": user["user_id"],
        "username": user["username"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "store_id": user["store_id"],
        "store_name": _store_name(connection, user["store_id"]),
        "warehouse_id": user["warehouse_id"],
        "warehouse_name": "Warehouse (inventory location 0)" if user["warehouse_id"] == 0 else None,
    }


@router.get("/me")
def current_session(user=Depends(get_current_user), connection=Depends(get_db)):
    return _public_user(connection, user)


@router.post("/logout")
def logout(user=Depends(get_current_user)):
    return {"success": True}


@router.post("/password")
def change_password(
    data: PasswordChangeRequest,
    user=Depends(get_current_user),
    connection=Depends(get_db),
):
    row = connection.execute(
        "SELECT password_hash FROM app_users WHERE user_id = ?", (user["user_id"],)
    ).fetchone()
    if row is None or not verify_password(data.current_password, row["password_hash"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    connection.execute(
        "UPDATE app_users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?",
        (hash_password(data.new_password), user["user_id"]),
    )
    connection.commit()
    return {"success": True}


def _store_name(connection, store_id):
    if store_id is None:
        return None
    row = connection.execute(
        "SELECT name FROM store_metadata WHERE store_id = ?", (store_id,)
    ).fetchone()
    return row["name"] if row and row["name"] else f"Store #{store_id}"


def _public_user(connection, user):
    result = {
        key: user[key]
        for key in ("user_id", "username", "name", "email", "role", "store_id", "warehouse_id", "status", "created_at")
    }
    result["id"] = result.pop("user_id")
    result["store_name"] = _store_name(connection, result["store_id"])
    result["warehouse_name"] = (
        "Warehouse (inventory location 0)" if result["warehouse_id"] == 0 else None
    )
    return result
