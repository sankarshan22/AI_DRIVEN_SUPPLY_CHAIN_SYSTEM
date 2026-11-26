import sys
from pathlib import Path

from fastmcp import FastMCP
from last_order_service import get_last_order_details

# Add the main project folder to Python's module search path
BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
DEMAND_MODEL_DIR = PROJECT_DIR / "demand_model"

sys.path.insert(0, str(DEMAND_MODEL_DIR))

from forecast_service import get_forecast


def register_demand_tool(mcp: FastMCP) -> None:

    @mcp.tool()
    def predict_store_medicine_demand() -> dict:
        """Predict store-level demand using the trained forecasting model."""

        order_result = get_last_order_details()

        if not order_result.get("success"):
            return order_result

        order = order_result["sale"]

        try:
            forecast = get_forecast(
                store_id=int(order["store_id"]),
                medicine_id=int(order["medicine_id"]),
            )

            return {
                "success": True,
                "order_details": order,
                "store_id": forecast["store_id"],
                "medicine_id": forecast["medicine_id"],
                "forecast_from": forecast["forecast_from"],
                "horizon_days": forecast["horizon_days"],
                "daily_forecast": forecast["daily_forecast"],
                "predicted_demand": forecast["total_forecast"],
                "safety_stock": forecast["safety_stock"],
                "forecast_with_buffer": forecast["forecast_with_buffer"],
            }

        except (ValueError, FileNotFoundError) as exc:
            return {
                "success": False,
                "error": str(exc),
            }