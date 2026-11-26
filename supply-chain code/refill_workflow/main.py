import logging
import sys
import threading
import uuid
from pathlib import Path
from typing import Dict

from dotenv import load_dotenv

# Allow: python refill_workflow/main.py
# Package imports already have the parent directory on sys.path.
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from refill_workflow.graph import build_refill_graph


logger = logging.getLogger(__name__)
load_dotenv()

_execution_lock = threading.Lock()
_execution_running = False
_compiled_graph = build_refill_graph()


def execute_refill_workflow(store_id: int | None = None) -> Dict:
    """Execute pending refill jobs, optionally limited to one store."""
    global _execution_running
    if not _execution_lock.acquire(blocking=False):
        return {
            "success": False,
            "status_code": 409,
            "execution_id": None,
            "error": "A refill workflow execution is already running.",
            "message": "A refill workflow execution is already running.",
            "running": True,
        }

    _execution_running = True
    execution_id = str(uuid.uuid4())
    try:
        initial_state = {
            "execution_id": execution_id,
            "execution_status": "running",
            "jobs": [],
            "current_index": 0,
            "error": None,
            "processed_jobs": 0,
            "successful_jobs": 0,
            "failed_jobs": 0,
            "failed_job_ids": [],
            "total_medicines_requiring_refill": 0,
            "total_requested_refill_quantity": 0,
            "warehouse_shortages": 0,
            "decision_output": [],
            "status_code": 200,
            "message": None,
        }
        if store_id is not None:
            initial_state["store_id"] = store_id
        final_state = _compiled_graph.invoke(initial_state)
        status_code = int(final_state.get("status_code", 200))
        message = final_state.get("message")
        if status_code == 404:
            return {
                "success": False,
                "status_code": 404,
                "execution_id": execution_id,
                "execution_status": "failed",
                "error": "No pending refill job details found.",
                "decisions": [],
            }
        if status_code == 400:
            return {
                "success": False,
                "status_code": 400,
                "execution_id": execution_id,
                "execution_status": "failed",
                "error": message or "Error in LLM calling.",
                "decisions": [],
            }
        report = {
            "decisions": list(final_state.get("decision_output", [])),
        }
        logger.info("Refill execution %s completed: %s", execution_id, report)
        return {"success": True, **report}
    except Exception as exc:
        logger.exception("Refill workflow execution %s failed", execution_id)
        return {
            "success": False,
            "execution_id": execution_id,
            "execution_status": "failed",
            "error": str(exc),
        }
    finally:
        _execution_running = False
        _execution_lock.release()


