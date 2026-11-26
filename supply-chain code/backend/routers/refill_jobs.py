import logging
import threading

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response

from backend.database import get_db
from backend.security import require_roles


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/refill-jobs", tags=["refill jobs"])
_workflow_run_lock = threading.Lock()


def process_pending_refill_jobs(store_id: int | None = None) -> None:
    try:
        from refill_workflow.main import execute_refill_workflow

        result = execute_refill_workflow(store_id=store_id)
        if not result.get("success"):
            logger.error("Refill workflow did not complete successfully: %s", result.get("error"))
    except Exception:
        logger.exception("Could not run the configured refill workflow.")


def _run_refill_workflow(store_id: int | None) -> None:
    try:
        process_pending_refill_jobs(store_id)
    finally:
        _workflow_run_lock.release()


@router.post("/run")
def run_refill_recommendations(
    background_tasks: BackgroundTasks,
    response: Response,
    store_id: int | None = Query(default=None, gt=0),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    if user["role"] == "STORE":
        if store_id is not None and store_id != user["store_id"]:
            raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
        scoped_store = int(user["store_id"])
    else:
        scoped_store = store_id

    query = "SELECT COUNT(*) FROM refill_jobs WHERE status = 'pending'"
    parameters: list[object] = []
    if scoped_store is not None:
        query += " AND store_id = ?"
        parameters.append(scoped_store)
    pending_count = int(connection.execute(query, parameters).fetchone()[0])
    if pending_count == 0:
        return {
            "success": True,
            "queued": False,
            "pending_jobs": 0,
            "message": "There are no pending refill jobs to process.",
        }

    if not _workflow_run_lock.acquire(blocking=False):
        raise HTTPException(status_code=409, detail="A refill workflow is already running.")

    try:
        background_tasks.add_task(_run_refill_workflow, scoped_store)
    except Exception:
        _workflow_run_lock.release()
        raise

    response.status_code = 202
    return {
        "success": True,
        "queued": True,
        "pending_jobs": pending_count,
        "store_id": scoped_store,
        "message": "AI refill recommendations have been started.",
    }


@router.get("")
def list_refill_jobs(
    store_id: int | None = Query(default=None, gt=0),
    status: str | None = Query(
        default=None, pattern=r"^(pending|in_progress|done|success|failed)$"
    ),
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE", "WAREHOUSE")),
):
    if user["role"] == "STORE":
        if store_id is not None and store_id != user["store_id"]:
            raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
        scoped_store = int(user["store_id"])
    else:
        scoped_store = store_id if user["role"] == "MANAGER" else None
    status_filter = "done" if status == "success" else status

    query = """
        SELECT j.job_id, j.store_id, j.medicine_id, j.quantity, j.status, j.attempts,
               j.last_error, j.created_at, j.updated_at, m.medicine_name,
               sm.name AS store_name
        FROM refill_jobs j
        JOIN medicines m ON m.medicine_id = j.medicine_id
        LEFT JOIN store_metadata sm ON sm.store_id = j.store_id
        WHERE 1 = 1
    """
    params: list[object] = []
    if scoped_store is not None:
        query += " AND j.store_id = ?"
        params.append(scoped_store)
    if status_filter:
        query += " AND j.status = ?"
        params.append(status_filter)
    query += " ORDER BY j.created_at DESC, j.job_id DESC"
    rows = connection.execute(query, params).fetchall()
    jobs = []
    for row in rows:
        job = _job_record(row, connection)
        if user["role"] == "WAREHOUSE":
            job = _warehouse_job_record(job)
        jobs.append(job)
    return jobs


@router.get("/{job_id}")
def get_refill_job(
    job_id: int,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE", "WAREHOUSE")),
):
    row = _get_job_row(connection, job_id)
    if user["role"] == "STORE" and row["store_id"] != user["store_id"]:
        raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
    job = _job_record(row, connection)
    if user["role"] == "WAREHOUSE":
        job = _warehouse_job_record(job)
    return job


@router.post("/{job_id}/retry")
def retry_refill_job(
    job_id: int,
    connection=Depends(get_db),
    user=Depends(require_roles("MANAGER", "STORE")),
):
    row = _get_job_row(connection, job_id)
    if user["role"] == "STORE" and row["store_id"] != user["store_id"]:
        raise HTTPException(status_code=403, detail="Access is restricted to your assigned store.")
    if row["status"] != "failed":
        raise HTTPException(status_code=409, detail="Only failed refill jobs can be retried.")
    connection.execute(
        """
        UPDATE refill_jobs
        SET status = 'pending', last_error = NULL, locked_at = NULL,
            next_retry_at = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE job_id = ?
        """,
        (job_id,),
    )
    connection.commit()
    updated = _get_job_row(connection, job_id)
    return {
        "success": True,
        "message": "Refill job returned to pending. Run AI Refill Recommendations to evaluate it.",
        "job": _job_record(updated, connection),
    }


def _get_job_row(connection, job_id):
    row = connection.execute(
        """
        SELECT j.job_id, j.store_id, j.medicine_id, j.quantity, j.status, j.attempts,
               j.last_error, j.created_at, j.updated_at, m.medicine_name,
               sm.name AS store_name
        FROM refill_jobs j
        JOIN medicines m ON m.medicine_id = j.medicine_id
        LEFT JOIN store_metadata sm ON sm.store_id = j.store_id
        WHERE j.job_id = ?
        """,
        (job_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Refill job not found.")
    return row


def _job_record(row, connection):
    decisions = connection.execute(
        """
        SELECT agent_type, refill_needed, replenishment_quantity,
               replenishment_message, human_decision, created_at
        FROM refill_decisions WHERE job_id = ?
        """,
        (row["job_id"],),
    ).fetchall()
    output = {}
    for decision in decisions:
        output[f"{decision['agent_type']}_agent_decision"] = {
            "refill_needed": bool(decision["refill_needed"]),
            "recommended_quantity": decision["replenishment_quantity"],
            "reasoning": decision["replenishment_message"],
            "human_decision": decision["human_decision"],
            "evaluated_at": decision["created_at"],
        }
    return {
        "id": int(row["job_id"]),
        "store_id": int(row["store_id"]),
        "store_name": row["store_name"] or f"Store #{row['store_id']}",
        "medicine_id": int(row["medicine_id"]),
        "medicine_name": row["medicine_name"],
        "quantity_sold": float(row["quantity"]),
        "status": "success" if row["status"] == "done" else row["status"],
        "attempts": int(row["attempts"]),
        "error_message": row["last_error"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "decisions": output,
    }


def _warehouse_job_record(job):
    return {
        key: job[key]
        for key in (
            "id",
            "medicine_id",
            "medicine_name",
            "quantity_sold",
            "status",
            "attempts",
            "created_at",
            "updated_at",
        )
    } | {
        "decisions": {
            "warehouse_agent_decision": {
                key: value
                for key, value in job["decisions"].get("warehouse_agent_decision", {}).items()
                if key not in ("reasoning",)
            }
        }
    }
