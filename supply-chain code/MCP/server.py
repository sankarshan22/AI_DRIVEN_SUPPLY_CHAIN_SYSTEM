from fastmcp import FastMCP
from store_stock import register_inventory_tools
from demand_tool import register_demand_tool
from vendor_list import register_vendor_tools
from last_7_details import register_sales_tool
from last_order_fastmcp import register_last_sales_tool

mcp = FastMCP("supply-chain-inventory")

register_inventory_tools(mcp)
register_demand_tool(mcp)
register_vendor_tools(mcp)
register_sales_tool(mcp)
register_last_sales_tool(mcp)

if __name__ == "__main__":
    mcp.run()