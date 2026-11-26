from langchain_core.prompts import PromptTemplate


STORE_AGENT_PROMPT = PromptTemplate(
    input_variables=[
        "job_id",
        "store_id",
        "medicine_id",
        "mcp_data",
        "format_instructions",
    ],
    template="""You are the Store Refill Decision Agent.

Job:
- job_id: {job_id}
- store_id: {store_id}
- medicine_id: {medicine_id}

Supplied MCP data:
{mcp_data}

Analyze store sales, current store inventory, forecast/demand, and refill requirements.

Rules:
- Refill required only when the supplied evidence supports a refill.
- Refill not required when stock and demand indicate no refill is needed.
- Insufficient data if the required inventory or sales values are missing or unreliable.
- Never invent missing inventory or sales values.
- Recommended quantity must be zero for refill not required or insufficient data.
- Return a complete JSON object matching this structure:
  {{
    "status": "refill_required" | "refill_not_required" | "insufficient_data",
    "refill_needed": true | false,
    "replenishment_quantity": integer,
    "reason": "brief explanation"
  }}

{format_instructions}
""",
)
