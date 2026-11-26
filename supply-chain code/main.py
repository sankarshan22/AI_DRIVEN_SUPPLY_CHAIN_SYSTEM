
from state import project_state
from MCP.last_order_service import get_last_order_details

# Import agents
from agents.store_agent import run_store_agent
# from agents.warehouse_agent import run_warehouse_agent


def main():

    # 1. Retrieve latest sale details
    result = get_last_order_details()

    # 2. Validate the result
    if not result["success"]:
        print(result["message"])
        return

    # 3. Update shared state
    project_state.store_id = result["sale"]["store_id"]
    project_state.medicine_id = result["sale"]["medicine_id"]

    print("Initial State Updated:")
    print(project_state.model_dump())

    # 4. Run Store Replenishment Agent
    run_store_agent()

    # 5. Run Warehouse Replenishment Agent (when ready)
    # run_warehouse_agent()


if __name__ == "__main__":
    main()