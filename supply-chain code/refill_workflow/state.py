from typing import Any, Dict, List, Optional, TypedDict


class RefillWorkflowState(TypedDict, total=False):
    jobs: List[Dict[str, Any]]
    current_index: int
    job_id: Optional[int]
    store_id: Optional[int]
    medicine_id: Optional[int]
    mcp_data: Dict[str, Any]
    store_decision: Optional[Dict[str, Any]]
    warehouse_decision: Optional[Dict[str, Any]]
    execution_id: str
    execution_status: str
    error: Optional[str]
    claimed: bool
    processed_jobs: int
    successful_jobs: int
    failed_jobs: int
    total_medicines_requiring_refill: int
    total_requested_refill_quantity: int
    warehouse_shortages: int
    failed_job_ids: List[int]
    decision_output: List[Dict[str, Any]]
    status_code: int
    message: Optional[str]
