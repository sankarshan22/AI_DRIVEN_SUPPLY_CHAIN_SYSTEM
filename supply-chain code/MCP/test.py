from fastmcp import FastMCP
from inventory_tools import register_inventory_tools

mcp = FastMCP("supply-chain-inventory")

register_inventory_tools(mcp)

if __name__ == "__main__":
    mcp.run()