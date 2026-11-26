import logging
from typing import Dict

from db import get_connection


logger = logging.getLogger(__name__)


def fetch_pending_jobs(state: Dict) -> Dict:
    """Fetch pending refill jobs without processing or changing them."""
    store_id = state.get("store_id")
    query = """
        SELECT job_id, store_id, medicine_id
        FROM refill_jobs
        WHERE status = 'pending'
    """
    parameters: tuple[int, ...] = ()
    if store_id is not None:
        query += " AND store_id = ?"
        parameters = (int(store_id),)
    query += " ORDER BY created_at ASC, job_id ASC"

    conn = get_connection()
    try:
        rows = conn.execute(query, parameters).fetchall()
    finally:
        conn.close()

    jobs = [dict(row) for row in rows]
    logger.info("Found %d pending refill jobs", len(jobs))
    return {
        "jobs": jobs,
        "current_index": 0,
        "processed_jobs": 0,
        "successful_jobs": 0,
        "failed_jobs": 0,
        "failed_job_ids": [],
        "total_medicines_requiring_refill": 0,
        "total_requested_refill_quantity": 0,
        "warehouse_shortages": 0,
        "decision_output": [],
        "status_code": 404 if not jobs else 200,
        "message": "No pending refill job details found." if not jobs else None,
    }


def update_job_state(state: Dict) -> Dict:
    """Move the workflow state to the next job."""
    jobs = state.get("jobs", [])
    index = int(state.get("current_index", 0))
    if index >= len(jobs):
        return {}

    job = jobs[index]
    return {
        "job_id": int(job["job_id"]),
        "store_id": int(job["store_id"]),
        "medicine_id": int(job["medicine_id"]),
        "mcp_data": {},
        "store_decision": None,
        "warehouse_decision": None,
        "error": None,
        "claimed": False,
    }


def claim_current_job(state: Dict) -> Dict:
    """Atomically claim the current pending job as in_progress."""
    job_id = state.get("job_id")
    if job_id is None:
        return {"claimed": False}

    with get_connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT status FROM refill_jobs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
        if row is None or row["status"] != "pending":
            conn.commit()
            return {"claimed": False}

        conn.execute(
            """
            UPDATE refill_jobs
            SET status = 'in_progress',
                attempts = attempts + 1,
                locked_at = CURRENT_TIMESTAMP,
                last_error = NULL,
                updated_at = CURRENT_TIMESTAMP
            WHERE job_id = ? AND status = 'pending'
            """,
            (job_id,),
        )
        conn.commit()

    logger.info("Claimed refill job %s", job_id)
    return {"claimed": True}
