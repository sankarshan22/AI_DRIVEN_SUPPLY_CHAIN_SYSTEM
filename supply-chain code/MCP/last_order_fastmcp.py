from fastmcp import FastMCP

from last_order_service import (
    get_last_order_details as fetch_last_order_details,
)


mcp = FastMCP("last-order-service")

def register_last_sales_tool(mcp: FastMCP) -> None:
    @mcp.tool(name="get_last_order_details")
    def get_last_order_details_tool() -> dict:
        """Return the latest order details from the sales table."""

        return fetch_last_order_details()


if __name__ == "__main__":
    mcp.run()
