import os
from typing import Dict

from langchain_core.output_parsers import PydanticOutputParser
from langchain_groq import ChatGroq
from pydantic import BaseModel, Field

from refill_workflow.prompts.store_agent_prompt import STORE_AGENT_PROMPT


MODEL_NAME = "openai/gpt-oss-120b"


class StoreDecision(BaseModel):
    status: str = Field(pattern="^(refill_required|refill_not_required|insufficient_data)$")
    refill_needed: bool
    replenishment_quantity: int = Field(ge=0)
    reason: str


def initialize_store_llm() -> ChatGroq:
    if not os.getenv("GROQ_API_KEY"):
        raise RuntimeError("GROQ_API_KEY is not set.")
    return ChatGroq(model=MODEL_NAME, temperature=0)


def make_store_decision(state: Dict) -> Dict:
    """Use the Groq LLM to decide whether the store needs a refill."""
    parser = PydanticOutputParser(pydantic_object=StoreDecision)
    llm = initialize_store_llm()
    prompt = STORE_AGENT_PROMPT.partial(format_instructions=parser.get_format_instructions())
    response = llm.invoke(prompt.format_prompt(
        job_id=state["job_id"],
        store_id=state["store_id"],
        medicine_id=state["medicine_id"],
        mcp_data=state["mcp_data"],
    ).to_messages())
    decision = parser.parse(response.content)

    if decision.status != "refill_required":
        decision.replenishment_quantity = 0
        decision.refill_needed = False

    return {"store_decision": decision.model_dump()}
