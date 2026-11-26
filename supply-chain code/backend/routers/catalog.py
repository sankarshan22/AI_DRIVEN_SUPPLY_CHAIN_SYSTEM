import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.database import get_db
from backend.schemas import MedicineCreate, MedicineUpdate
from backend.security import require_roles


router = APIRouter(tags=["catalog"])


@router.get("/medicines")
def list_medicines(
    search: str | None = Query(default=None, max_length=200),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    sql = """
        SELECT medicine_id, medicine_name, tablets_per_strip, unit_price
        FROM medicines
    """
    parameters = ()
    if search:
        sql += " WHERE medicine_name LIKE ?"
        parameters = (f"%{search.strip()}%",)
    sql += " ORDER BY medicine_id"
    return [_medicine_record(row) for row in connection.execute(sql, parameters).fetchall()]


@router.post("/medicines", status_code=201)
def create_medicine(
    data: MedicineCreate,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    try:
        if data.tablets_per_strip is None:
            cursor = connection.execute(
                "INSERT INTO medicines (medicine_name, unit_price) VALUES (?, ?)",
                (data.medicine_name.strip(), data.unit_price),
            )
        else:
            cursor = connection.execute(
                """
                INSERT INTO medicines (medicine_name, tablets_per_strip, unit_price)
                VALUES (?, ?, ?)
                """,
                (data.medicine_name.strip(), data.tablets_per_strip, data.unit_price),
            )
        connection.commit()
    except sqlite3.IntegrityError as exc:
        connection.rollback()
        raise HTTPException(status_code=409, detail="A medicine with this name already exists.") from exc
    row = connection.execute(
        """
        SELECT medicine_id, medicine_name, tablets_per_strip, unit_price
        FROM medicines WHERE medicine_id = ?
        """,
        (cursor.lastrowid,),
    ).fetchone()
    return _medicine_record(row)


@router.put("/medicines/{medicine_id}")
def update_medicine(
    medicine_id: int,
    data: MedicineUpdate,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    updates = data.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=422, detail="At least one medicine field must be provided.")
    current = connection.execute(
        "SELECT medicine_id FROM medicines WHERE medicine_id = ?", (medicine_id,)
    ).fetchone()
    if current is None:
        raise HTTPException(status_code=404, detail="Medicine not found.")
    if "medicine_name" in updates:
        updates["medicine_name"] = updates["medicine_name"].strip()
    columns = ", ".join(f"{key} = ?" for key in updates)
    try:
        connection.execute(
            f"UPDATE medicines SET {columns} WHERE medicine_id = ?",
            (*updates.values(), medicine_id),
        )
        connection.commit()
    except sqlite3.IntegrityError as exc:
        connection.rollback()
        raise HTTPException(status_code=409, detail="A medicine with this name already exists.") from exc
    row = connection.execute(
        """
        SELECT medicine_id, medicine_name, tablets_per_strip, unit_price
        FROM medicines WHERE medicine_id = ?
        """,
        (medicine_id,),
    ).fetchone()
    return _medicine_record(row)


@router.delete("/medicines/{medicine_id}")
def delete_medicine(
    medicine_id: int,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER")),
):
    try:
        references = connection.execute(
            """
            SELECT
                (SELECT COUNT(*) FROM inventory WHERE medicine_id = ?) +
                (SELECT COUNT(*) FROM sales WHERE medicine_id = ?) +
                (SELECT COUNT(*) FROM refill_jobs WHERE medicine_id = ?) AS count
            """,
            (medicine_id, medicine_id, medicine_id),
        ).fetchone()["count"]
        if references:
            raise HTTPException(
                status_code=409,
                detail="This medicine is referenced by inventory or transaction history and cannot be deleted.",
            )
        cursor = connection.execute(
            "DELETE FROM medicines WHERE medicine_id = ?", (medicine_id,)
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Medicine not found.")
        connection.commit()
    except sqlite3.IntegrityError as exc:
        connection.rollback()
        raise HTTPException(
            status_code=409,
            detail="This medicine is referenced by inventory or transaction history and cannot be deleted.",
        ) from exc
    return {"success": True, "medicine_id": medicine_id}


def _medicine_record(row):
    return {
        "id": int(row["medicine_id"]),
        "medicine_id": int(row["medicine_id"]),
        "medicine_name": row["medicine_name"],
        "name": row["medicine_name"],
        "tablets_per_strip": int(row["tablets_per_strip"]),
        "unit_price": float(row["unit_price"]),
    }
