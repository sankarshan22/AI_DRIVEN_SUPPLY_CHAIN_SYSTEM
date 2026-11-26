import logging
import uuid
from datetime import datetime
from typing import Dict

from langgraph.graph import END, StateGraph

from db import get_connection
from refill_workflow.mcp_client import get_mcp_data
from refill_workflow.state import RefillWorkflowState
from refill_workflow.store_agent import make_store_decision
from refill_workflow.warehouse_agent import make_warehouse_decision
from refill_workflow.worker_agent import (
    claim_current_job,
    fetch_pending_jobs,
    update_job_state,
)


logger = logging.getLogger(__name__)


def check_jobs(state: RefillWorkflowState) -> str:
    return "continue" if state["jobs"] else "finish"


def check_more_jobs(state: RefillWorkflowState) -> str:
    return "continue" if state["current_index"] < len(state["jobs"]) else "finish"


def check_claim(state: RefillWorkflowState) -> str:
    return "process" if state.get("claimed") else "skip"


def fetch_mcp_data(state: RefillWorkflowState) -> Dict:
    try:
        data = get_mcp_data(
            int(state["job_id"]),
            int(state["store_id"]),
            int(state["medicine_id"]),
        )
        return {"mcp_data": data, "error": None}
    except Exception as exc:
        logger.exception("MCP data retrieval failed for job %s", state["job_id"])
        return {"mcp_data": {}, "error": f"MCP data retrieval failed: {exc}"}


def run_store_agent(state: RefillWorkflowState) -> Dict:
    if state.get("error"):
        return {}
    try:
        return make_store_decision(dict(state))
    except Exception as exc:
        logger.exception("Store agent failed for job %s", state["job_id"])
        return {
            "store_decision": None,
            "error": f"Store agent failed: {exc}",
            "status_code": 400,
            "message": f"Error in LLM calling: {exc}",
        }


def run_warehouse_agent(state: RefillWorkflowState) -> Dict:
    if state.get("error"):
        return {}
    try:
        return make_warehouse_decision(dict(state))
    except Exception as exc:
        logger.exception("Warehouse agent failed for job %s", state["job_id"])
        return {
            "warehouse_decision": None,
            "error": f"Warehouse agent failed: {exc}",
            "status_code": 400,
            "message": f"Error in LLM calling: {exc}",
        }


def save_decision(state: RefillWorkflowState) -> Dict:
    job_id = int(state["job_id"])
    processed = int(state.get("processed_jobs", 0)) + 1
    successful = int(state.get("successful_jobs", 0))
    failed = int(state.get("failed_jobs", 0))
    failed_ids = list(state.get("failed_job_ids", []))

    if state.get("error"):
        failed += 1
        failed_ids.append(job_id)
        try:
            with get_connection() as conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute(
                    """
                    UPDATE refill_jobs
                    SET status = 'failed',
                        last_error = ?,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE job_id = ?
                    """,
                    (str(state["error"])[:1000], job_id),
                )
                conn.commit()
        except Exception as exc:
            logger.exception("Could not mark refill job %s failed", job_id)
            return {
                "processed_jobs": processed,
                "failed_jobs": failed,
                "failed_job_ids": failed_ids,
                "error": f"{state.get('error')}; status update failed: {exc}",
            }
    else:
        store = state["store_decision"]
        warehouse = state["warehouse_decision"]
        try:
            with get_connection() as conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute(
                    """
                    INSERT INTO refill_decisions
                        (job_id, agent_type, refill_needed,
                         replenishment_quantity, replenishment_message)
                    VALUES (?, 'store', ?, ?, ?)
                    ON CONFLICT(job_id, agent_type) DO UPDATE SET
                        refill_needed = excluded.refill_needed,
                        replenishment_quantity = excluded.replenishment_quantity,
                        replenishment_message = excluded.replenishment_message,
                        created_at = CURRENT_TIMESTAMP
                    """,
                    (
                        job_id,
                        1 if store["refill_needed"] else 0,
                        int(store["replenishment_quantity"]),
                        store["reason"],
                    ),
                )
                conn.execute(
                    """
                    INSERT INTO refill_decisions
                        (job_id, agent_type, refill_needed,
                         replenishment_quantity, replenishment_message)
                    VALUES (?, 'warehouse', ?, ?, ?)
                    ON CONFLICT(job_id, agent_type) DO UPDATE SET
                        refill_needed = excluded.refill_needed,
                        replenishment_quantity = excluded.replenishment_quantity,
                        replenishment_message = excluded.replenishment_message,
                        created_at = CURRENT_TIMESTAMP
                    """,
                    (
                        job_id,
                        1 if warehouse["refill_needed"] else 0,
                        int(warehouse["fulfillable_quantity"]),
                        warehouse["reason"],
                    ),
                )
                conn.execute(
                    """
                    UPDATE refill_jobs
                    SET status = 'done',
                        last_error = NULL,
                        locked_at = NULL,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE job_id = ?
                    """,
                    (job_id,),
                )
                conn.commit()
            successful += 1

            requires_refill = int(store["refill_needed"])
            requested = int(store["replenishment_quantity"])
            shortage = int(warehouse["shortage"])
        except Exception as exc:
            logger.exception("Decision save failed for job %s", job_id)
            failed += 1
            failed_ids.append(job_id)
            try:
                with get_connection() as conn:
                    conn.execute(
                        """
                        UPDATE refill_jobs
                        SET status = 'failed',
                            last_error = ?,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE job_id = ?
                        """,
                        (f"Decision save failed: {exc}"[:1000], job_id),
                    )
                    conn.commit()
            except Exception:
                logger.exception("Could not mark save-failed job %s", job_id)
            return {
                "processed_jobs": processed,
                "successful_jobs": successful,
                "failed_jobs": failed,
                "failed_job_ids": failed_ids,
                "error": f"Decision save failed: {exc}",
            }

    result = {
        "processed_jobs": processed,
        "successful_jobs": successful,
        "failed_jobs": failed,
        "failed_job_ids": failed_ids,
    }
    if not state.get("error"):
        result["total_medicines_requiring_refill"] = int(state.get("total_medicines_requiring_refill", 0)) + requires_refill
        result["total_requested_refill_quantity"] = int(state.get("total_requested_refill_quantity", 0)) + requested
        result["warehouse_shortages"] = int(state.get("warehouse_shortages", 0)) + shortage
        decision_output = list(state.get("decision_output", []))
        mcp_data = state.get("mcp_data", {})
        present_quantity_at_store = float(
            mcp_data.get("store_inventory", {}).get("available_quantity", 0) or 0
        )
        present_quantity_at_warehouse = float(
            mcp_data.get("warehouse_inventory", {}).get("available_quantity", 0) or 0
        )
        decision_output.append({
            "job_id": int(state["job_id"]),
            "medicine_id": int(state["medicine_id"]),
            "store_id": int(state["store_id"]),
            "present_quantity_at_store": present_quantity_at_store,
            "present_quantity_at_warehouse": present_quantity_at_warehouse,
            "refill_qunatity_at_store": requested,
            "refill_qunatity_at_warehouse": int(warehouse["fulfillable_quantity"]),
        })
        result["decision_output"] = decision_output
    return result


def increment_index(state: RefillWorkflowState) -> Dict:
    return {"current_index": int(state["current_index"]) + 1}


def skip_job(state: RefillWorkflowState) -> Dict:
    return {
        "processed_jobs": int(state.get("processed_jobs", 0)),
    }


def build_refill_graph():
    workflow = StateGraph(RefillWorkflowState)

    workflow.add_node("fetch_jobs", fetch_pending_jobs)
    workflow.add_node("update_job", update_job_state)
    workflow.add_node("claim_job", claim_current_job)
    workflow.add_node("mcp", fetch_mcp_data)
    workflow.add_node("store", run_store_agent)
    workflow.add_node("warehouse", run_warehouse_agent)
    workflow.add_node("save", save_decision)
    workflow.add_node("increment", increment_index)
    workflow.add_node("skip", skip_job)

    workflow.set_entry_point("fetch_jobs")
    workflow.add_conditional_edges(
        "fetch_jobs",
        check_jobs,
        {"continue": "update_job", "finish": END},
    )
    workflow.add_edge("update_job", "claim_job")
    workflow.add_conditional_edges(
        "claim_job",
        check_claim,
        {"process": "mcp", "skip": "increment"},
    )
    workflow.add_edge("mcp", "store")
    workflow.add_edge("store", "warehouse")
    workflow.add_edge("warehouse", "save")
    workflow.add_edge("save", "increment")
    workflow.add_edge("skip", "increment")
    workflow.add_conditional_edges(
        "increment",
        check_more_jobs,
        {"continue": "update_job", "finish": END},
    )
    return workflow.compile()
