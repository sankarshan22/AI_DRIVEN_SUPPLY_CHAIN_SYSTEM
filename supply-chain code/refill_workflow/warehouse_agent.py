import os
from typing import Dict

from langchain_core.output_parsers import PydanticOutputParser
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field

from refill_workflow.prompts.warehouse_agent_prompt import WAREHOUSE_AGENT_PROMPT


MODEL_NAME = "openai/gpt-oss-120b"


class WarehouseDecision(BaseModel):
    fulfillment_status: str = Field(
        pattern="^(fulfilled|partially_fulfilled|not_fulfilled|insufficient_data)$"
    )
    refill_needed: bool
    fulfillable_quantity: int = Field(ge=0)
    shortage: int = Field(ge=0)
    reason: str


def initialize_warehouse_llm() -> ChatGroq:
    if not os.getenv("GROQ_API_KEY"):
        raise RuntimeError("GROQ_API_KEY is not set.")
    return ChatGroq(model=MODEL_NAME, temperature=0)


def make_warehouse_decision(state: Dict) -> Dict:
    """Use the Groq LLM to allocate warehouse stock."""
    store_decision = state.get("store_decision") or {}
    requested = int(store_decision.get("replenishment_quantity", 0) or 0)
    if not store_decision.get("refill_needed", False):
        requested = 0

    parser = PydanticOutputParser(pydantic_object=WarehouseDecision)
    llm = initialize_warehouse_llm()
    prompt = WAREHOUSE_AGENT_PROMPT.partial(format_instructions=parser.get_format_instructions())
    response = llm.invoke(prompt.format_prompt(
        job_id=state["job_id"],
        medicine_id=state["medicine_id"],
        requested_quantity=requested,
        store_decision=store_decision,
        mcp_data=state["mcp_data"],
    ).to_messages())
    decision = parser.parse(response.content)

    if requested == 0:
        decision.refill_needed = False
        decision.fulfillable_quantity = 0
        decision.shortage = 0
    else:
        warehouse = state.get("mcp_data", {}).get("warehouse_inventory", {})
        available = warehouse.get("available_quantity")
        if isinstance(available, (int, float)):
            available_quantity = max(0, int(available))
            decision.fulfillable_quantity = min(requested, available_quantity)
            decision.shortage = max(requested - decision.fulfillable_quantity, 0)
            if decision.shortage == 0:
                decision.fulfillment_status = "fulfilled"
            elif decision.fulfillable_quantity > 0:
                decision.fulfillment_status = "partially_fulfilled"
            else:
                decision.fulfillment_status = "not_fulfilled"
        else:
            decision.fulfillable_quantity = 0
            decision.shortage = requested
            decision.fulfillment_status = "insufficient_data"

    return {"warehouse_decision": decision.model_dump()}
