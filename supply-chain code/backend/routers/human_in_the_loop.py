from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict

from backend.database import get_db
from backend.security import authorize_warehouse_scope, require_roles


router = APIRouter(prefix="/refill-jobs", tags=["human approval"])


class HumanDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    human_decision: Literal["accept", "reject"]


class TransferResult(BaseModel):
    status: Literal[
        "not_performed",
        "awaiting_other_approval",
        "blocked_by_rejection",
        "completed",
    ]
    quantity: float


class HumanDecisionResponse(BaseModel):
    success: bool
    job_id: int
    agent_type: Literal["store", "warehouse"]
    human_decision: Literal["accept", "reject"]
    transfer: TransferResult
    message: str


@router.post(
    "/{job_id}/decisions/{agent_type}/human-decision",
    response_model=HumanDecisionResponse,
)
def record_human_decision(
    job_id: int,
    agent_type: Literal["store", "warehouse"],
    data: HumanDecisionRequest,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE", "WAREHOUSE")),
):
    if user["role"] == "STORE" and agent_type != "store":
        raise HTTPException(
            status_code=403,
            detail="Store users may only decide on store recommendations.",
        )
    if user["role"] == "WAREHOUSE" and agent_type != "warehouse":
        raise HTTPException(
            status_code=403,
            detail="Warehouse users may only decide on warehouse recommendations.",
        )
    if user["role"] == "WAREHOUSE":
        warehouse_id = user["warehouse_id"]
        authorize_warehouse_scope(user, int(warehouse_id) if warehouse_id is not None else -1)

    try:
        connection.execute("BEGIN IMMEDIATE")
        recommendation = connection.execute(
            """
            SELECT j.store_id, j.medicine_id,
                   sd.decision_id AS store_decision_id,
                   sd.refill_needed AS store_refill_needed,
                   sd.replenishment_quantity AS store_quantity,
                   sd.human_decision AS store_human_decision,
                   wd.decision_id AS warehouse_decision_id,
                   wd.refill_needed AS warehouse_refill_needed,
                   wd.replenishment_quantity AS warehouse_quantity,
                   wd.human_decision AS warehouse_human_decision
            FROM refill_jobs j
            LEFT JOIN refill_decisions sd
                ON sd.job_id = j.job_id AND sd.agent_type = 'store'
            LEFT JOIN refill_decisions wd
                ON wd.job_id = j.job_id AND wd.agent_type = 'warehouse'
            WHERE j.job_id = ?
            """,
            (job_id,),
        ).fetchone()
        if recommendation is None:
            raise HTTPException(status_code=404, detail="Refill recommendation not found.")

        if user["role"] == "STORE" and recommendation["store_id"] != user["store_id"]:
            raise HTTPException(
                status_code=403,
                detail="Access is restricted to your assigned store.",
            )

        decision_id_key = f"{agent_type}_decision_id"
        human_decision_key = f"{agent_type}_human_decision"
        if recommendation[decision_id_key] is None:
            raise HTTPException(
                status_code=409,
                detail="The requested agent recommendation is not available.",
            )
        if recommendation[human_decision_key] is not None:
            raise HTTPException(
                status_code=409,
                detail="This recommendation has already been processed.",
            )

        store_quantity = float(recommendation["store_quantity"] or 0)
        warehouse_quantity = float(recommendation["warehouse_quantity"] or 0)
        if data.human_decision == "accept":
            if (
                recommendation["store_decision_id"] is None
                or recommendation["warehouse_decision_id"] is None
                or not recommendation["store_refill_needed"]
                or store_quantity <= 0
                or warehouse_quantity <= 0
            ):
                raise HTTPException(
                    status_code=409,
                    detail="This job does not have a transferable refill recommendation.",
                )

        connection.execute(
            "UPDATE refill_decisions SET human_decision = ? WHERE decision_id = ?",
            (data.human_decision, recommendation[decision_id_key]),
        )

        transfer = {"status": "not_performed", "quantity": 0}
        if data.human_decision == "accept":
            store_accepted = (
                agent_type == "store"
                or recommendation["store_human_decision"] == "accept"
            )
            warehouse_accepted = (
                agent_type == "warehouse"
                or recommendation["warehouse_human_decision"] == "accept"
            )
            any_rejected = (
                recommendation["store_human_decision"] == "reject"
                or recommendation["warehouse_human_decision"] == "reject"
            )
            if any_rejected:
                transfer["status"] = "blocked_by_rejection"
            elif not (store_accepted and warehouse_accepted):
                transfer["status"] = "awaiting_other_approval"
            else:
                transfer_quantity = min(store_quantity, warehouse_quantity)
                transfer["quantity"] = transfer_quantity
                _transfer_inventory(
                    connection,
                    int(recommendation["store_id"]),
                    int(recommendation["medicine_id"]),
                    transfer_quantity,
                )
                transfer["status"] = "completed"
        elif (
            recommendation["store_human_decision"] == "accept"
            or recommendation["warehouse_human_decision"] == "accept"
        ):
            transfer["status"] = "blocked_by_rejection"

        connection.commit()
    except HTTPException:
        connection.rollback()
        raise
    except Exception:
        connection.rollback()
        raise

    if transfer["status"] == "completed":
        message = f"Recommendation accepted; {transfer['quantity']:g} units transferred to the store."
    elif transfer["status"] == "awaiting_other_approval":
        message = "Recommendation accepted; transfer will occur after the other agent recommendation is accepted."
    elif transfer["status"] == "blocked_by_rejection":
        message = "Decision recorded; transfer was not made because a recommendation was rejected."
    else:
        message = "Recommendation rejected; inventory was not changed."

    return {
        "success": True,
        "job_id": job_id,
        "agent_type": agent_type,
        "human_decision": data.human_decision,
        "transfer": transfer,
        "message": message,
    }


def _transfer_inventory(connection, store_id: int, medicine_id: int, quantity: float) -> None:
    batches = connection.execute(
        """
        SELECT inventory_id, batch_id, expiry_date, quantity
        FROM inventory
        WHERE store_id = 0 AND medicine_id = ?
          AND quantity > 0 AND date(expiry_date) >= date('now')
        ORDER BY date(expiry_date), inventory_id
        """,
        (medicine_id,),
    ).fetchall()
    available = sum(float(batch["quantity"]) for batch in batches)
    if available < quantity:
        raise HTTPException(
            status_code=409,
            detail={
                "message": "Warehouse stock is no longer sufficient for this recommendation.",
                "available_quantity": available,
                "required_quantity": quantity,
            },
        )

    remaining = quantity
    for batch in batches:
        batch_quantity = float(batch["quantity"])
        transferred = min(batch_quantity, remaining)
        connection.execute(
            "UPDATE inventory SET quantity = quantity - ? WHERE inventory_id = ?",
            (transferred, batch["inventory_id"]),
        )

        store_batch = connection.execute(
            """
            SELECT inventory_id FROM inventory
            WHERE store_id = ? AND medicine_id = ? AND batch_id = ? AND expiry_date = ?
            ORDER BY inventory_id LIMIT 1
            """,
            (store_id, medicine_id, batch["batch_id"], batch["expiry_date"]),
        ).fetchone()
        if store_batch is None:
            connection.execute(
                """
                INSERT INTO inventory (store_id, medicine_id, batch_id, quantity, expiry_date)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    store_id,
                    medicine_id,
                    batch["batch_id"],
                    transferred,
                    batch["expiry_date"],
                ),
            )
        else:
            connection.execute(
                "UPDATE inventory SET quantity = quantity + ? WHERE inventory_id = ?",
                (transferred, store_batch["inventory_id"]),
            )

        remaining -= transferred
        if remaining <= 0:
            break
