import sqlite3
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR.parent / "pharmacy_inventory.db"
MODEL_PATH = BASE_DIR / "global_demand_forecasting_model.pkl"

FORECAST_WINDOW_DAYS = 7
SAFETY_BUFFER_PERCENT = 10
MAX_HORIZON = 30

_model_bundle = None


def load_model():
    """Load the trained model once and reuse it."""
    global _model_bundle

    if _model_bundle is None:
        if not MODEL_PATH.exists():
            raise FileNotFoundError(
                f"Model file not found: {MODEL_PATH}"
            )
        _model_bundle = joblib.load(MODEL_PATH)

    return _model_bundle


def build_history(store_id, medicine_id):
    """Build daily sales history for one store and medicine."""

    with sqlite3.connect(DB_PATH) as connection:
        bounds = pd.read_sql_query(
            """
            SELECT MIN(DATE(sale_date)) AS first_date,
                   MAX(DATE(sale_date)) AS last_date
            FROM sales
            """,
            connection,
        )

        sales = pd.read_sql_query(
            """
            SELECT DATE(sale_date) AS sale_date,
                   SUM(quantity) AS demand
            FROM sales
            WHERE store_id = ? AND medicine_id = ?
            GROUP BY DATE(sale_date)
            ORDER BY sale_date
            """,
            connection,
            params=(int(store_id), int(medicine_id)),
        )

    if sales.empty:
        raise ValueError(
            "No sales history found for this store and medicine."
        )

    first_date = bounds["first_date"].iloc[0]
    last_date = bounds["last_date"].iloc[0]

    if pd.isna(first_date) or pd.isna(last_date):
        raise ValueError("No sales dates found in the database.")

    sales["sale_date"] = pd.to_datetime(sales["sale_date"])

    dates = pd.date_range(first_date, last_date, freq="D")

    daily = (
        sales.set_index("sale_date")
        .reindex(dates, fill_value=0)
        .rename_axis("sale_date")
        .reset_index()
    )

    daily["demand"] = daily["demand"].astype(float)

    daily["day_of_week"] = daily["sale_date"].dt.dayofweek
    daily["month"] = daily["sale_date"].dt.month
    daily["is_weekend"] = (
        daily["day_of_week"] >= 5
    ).astype(int)

    daily["group_mean"] = (
        daily["demand"].shift(1).expanding().mean()
    )

    for lag in [1, 7, 14, 28]:
        daily[f"lag_{lag}"] = daily["demand"].shift(lag)

    for window in [7, 14, 28]:
        daily[f"rolling_{window}"] = (
            daily["demand"]
            .shift(1)
            .rolling(window=window, min_periods=1)
            .mean()
        )

    for weekday in range(7):
        mask = daily["day_of_week"] == weekday

        daily.loc[mask, f"weekday_mean_{weekday}"] = (
            daily.loc[mask, "demand"]
            .shift(1)
            .expanding()
            .mean()
        )

    for weekday in range(7):
        column = f"weekday_mean_{weekday}"
        daily[column] = daily[column].fillna(
            daily["group_mean"]
        )

    daily = daily.dropna(
        subset=["lag_28", "group_mean"]
    ).reset_index(drop=True)

    if daily.empty:
        raise ValueError(
            "Not enough history. More than 28 days of history is required."
        )

    return daily


def get_forecast(
    store_id,
    medicine_id,
    horizon=FORECAST_WINDOW_DAYS,
    safety_buffer=SAFETY_BUFFER_PERCENT,
):
    """Predict medicine demand without creating or updating project state."""

    if not 1 <= horizon <= MAX_HORIZON:
        raise ValueError(
            f"horizon must be between 1 and {MAX_HORIZON}"
        )

    bundle = load_model()

    model = bundle["model"]
    features = bundle["features"]
    categorical_features = bundle["categorical_features"]

    daily = build_history(store_id, medicine_id)

    latest = daily.iloc[-1]
    latest_date = latest["sale_date"]

    future_dates = pd.date_range(
        start=latest_date + pd.Timedelta(days=1),
        periods=horizon,
        freq="D",
    )

    rows = []

    for step, future_date in enumerate(future_dates, start=1):
        rows.append({
            "store_id": str(store_id),
            "medicine_id": str(medicine_id),
            "day_of_week": int(latest["day_of_week"]),
            "month": int(latest["month"]),
            "is_weekend": int(latest["is_weekend"]),
            "demand": float(latest["demand"]),
            "group_mean": float(latest["group_mean"]),
            "lag_1": float(latest["lag_1"]),
            "lag_7": float(latest["lag_7"]),
            "lag_14": float(latest["lag_14"]),
            "lag_28": float(latest["lag_28"]),
            "rolling_7": float(latest["rolling_7"]),
            "rolling_14": float(latest["rolling_14"]),
            "rolling_28": float(latest["rolling_28"]),
            "horizon": step,
            "future_day_of_week": int(future_date.dayofweek),
            "future_month": int(future_date.month),
            "future_is_weekend": int(
                future_date.dayofweek >= 5
            ),
            "future_weekday_mean": float(
                latest[f"weekday_mean_{future_date.dayofweek}"]
            ),
        })

    input_data = pd.DataFrame(rows)[features]

    for column in categorical_features:
        input_data[column] = input_data[column].astype(str)

    predicted = np.maximum(
        model.predict(input_data), 0
    )

    daily_forecast = pd.DataFrame({
        "forecast_date": future_dates,
        "predicted_demand": np.round(predicted, 2),
    })

    total_forecast = float(
        daily_forecast["predicted_demand"].sum()
    )

    safety_stock = total_forecast * safety_buffer / 100

    return {
        "store_id": int(store_id),
        "medicine_id": int(medicine_id),
        "forecast_from": str(latest_date.date()),
        "horizon_days": horizon,
        "daily_forecast": daily_forecast.to_dict(
            orient="records"
        ),
        "total_forecast": round(total_forecast, 2),
        "safety_stock": round(safety_stock, 2),
        "forecast_with_buffer": round(
            total_forecast + safety_stock, 2
        ),
    }

# import sqlite3
# from pathlib import Path

# import joblib
# import numpy as np
# import pandas as pd

# from state import project_state, update_sale_state

# BASE_DIR = Path(__file__).resolve().parent
# DB_PATH = BASE_DIR / "pharmacy_inventory.db"
# MODEL_PATH = BASE_DIR / "global_demand_forecasting_model.pkl"

# FORECAST_WINDOW_DAYS = 7      # keep as config; model supports 1 to 30
# SAFETY_BUFFER_PERCENT = 10    # applied after the forecast, not a model input
# MAX_HORIZON = 30

# _model_bundle = None          # loaded once, reused for every sale


# def load_model():
#     global _model_bundle
#     if _model_bundle is None:
#         if not MODEL_PATH.exists():
#             raise FileNotFoundError(
#                 "Model file not found. Run all training cells in model.ipynb first."
#             )
#         _model_bundle = joblib.load(MODEL_PATH)
#     return _model_bundle


# def build_history(store_id, medicine_id):
#     """Same feature engineering as model.ipynb, for one store and medicine."""
#     with sqlite3.connect(DB_PATH) as connection:
#         bounds = pd.read_sql_query(
#             """
#             SELECT MIN(DATE(sale_date)) AS first_date,
#                    MAX(DATE(sale_date)) AS last_date
#             FROM sales
#             """,
#             connection,
#         )
#         sales = pd.read_sql_query(
#             """
#             SELECT DATE(sale_date) AS sale_date, SUM(quantity) AS demand
#             FROM sales
#             WHERE store_id = ? AND medicine_id = ?
#             GROUP BY DATE(sale_date)
#             ORDER BY sale_date
#             """,
#             connection,
#             params=(int(store_id), int(medicine_id)),
#         )

#     if sales.empty:
#         raise ValueError("No sales history found for this store and medicine.")

#     sales["sale_date"] = pd.to_datetime(sales["sale_date"])

#     # Complete daily calendar (global date range), missing days = 0 demand
#     dates = pd.date_range(bounds["first_date"].iloc[0], bounds["last_date"].iloc[0], freq="D")
#     daily = (
#         sales.set_index("sale_date")
#         .reindex(dates, fill_value=0)
#         .rename_axis("sale_date")
#         .reset_index()
#     )
#     daily["demand"] = daily["demand"].astype(float)

#     daily["day_of_week"] = daily["sale_date"].dt.dayofweek
#     daily["month"] = daily["sale_date"].dt.month
#     daily["is_weekend"] = (daily["day_of_week"] >= 5).astype(int)
#     daily["group_mean"] = daily["demand"].shift(1).expanding().mean()

#     for lag in [1, 7, 14, 28]:
#         daily[f"lag_{lag}"] = daily["demand"].shift(lag)

#     for window in [7, 14, 28]:
#         daily[f"rolling_{window}"] = (
#             daily["demand"].shift(1).rolling(window=window, min_periods=1).mean()
#         )

#     for weekday in range(7):
#         mask = daily["day_of_week"] == weekday
#         daily.loc[mask, f"weekday_mean_{weekday}"] = (
#             daily.loc[mask, "demand"].shift(1).expanding().mean()
#         )
#     for weekday in range(7):
#         column = f"weekday_mean_{weekday}"
#         daily[column] = daily[column].fillna(daily["group_mean"])

#     daily = daily.dropna(subset=["lag_28", "group_mean"]).reset_index(drop=True)
#     if daily.empty:
#         raise ValueError("Not enough history (need more than 28 days) for this pair.")
#     return daily


# def get_forecast(store_id, medicine_id,
#                  horizon=FORECAST_WINDOW_DAYS,
#                  safety_buffer=SAFETY_BUFFER_PERCENT):
#     if horizon < 1 or horizon > MAX_HORIZON:
#         raise ValueError(f"horizon must be between 1 and {MAX_HORIZON}")

#     bundle = load_model()
#     model = bundle["model"]
#     features = bundle["features"]
#     categorical_features = bundle["categorical_features"]

#     daily = build_history(store_id, medicine_id)
#     latest = daily.iloc[-1]
#     latest_date = latest["sale_date"]

#     future_dates = pd.date_range(
#         start=latest_date + pd.Timedelta(days=1), periods=horizon, freq="D"
#     )

#     rows = []
#     for step, future_date in enumerate(future_dates, start=1):
#         rows.append({
#             "store_id": str(store_id),
#             "medicine_id": str(medicine_id),
#             "day_of_week": int(latest["day_of_week"]),
#             "month": int(latest["month"]),
#             "is_weekend": int(latest["is_weekend"]),
#             "demand": float(latest["demand"]),
#             "group_mean": float(latest["group_mean"]),
#             "lag_1": float(latest["lag_1"]),
#             "lag_7": float(latest["lag_7"]),
#             "lag_14": float(latest["lag_14"]),
#             "lag_28": float(latest["lag_28"]),
#             "rolling_7": float(latest["rolling_7"]),
#             "rolling_14": float(latest["rolling_14"]),
#             "rolling_28": float(latest["rolling_28"]),
#             "horizon": step,
#             "future_day_of_week": int(future_date.dayofweek),
#             "future_month": int(future_date.month),
#             "future_is_weekend": int(future_date.dayofweek >= 5),
#             "future_weekday_mean": float(latest[f"weekday_mean_{future_date.dayofweek}"]),
#         })

#     input_data = pd.DataFrame(rows)[features]
#     for column in categorical_features:
#         input_data[column] = input_data[column].astype(str)

#     predicted = np.maximum(model.predict(input_data), 0)

#     daily_forecast = pd.DataFrame({
#         "forecast_date": future_dates,
#         "predicted_demand": np.round(predicted, 2),
#     })

#     total_forecast = float(daily_forecast["predicted_demand"].sum())
#     safety_stock = total_forecast * safety_buffer / 100

#     return {
#         "store_id": int(store_id),
#         "medicine_id": int(medicine_id),
#         "forecast_from": latest_date.date(),
#         "horizon_days": horizon,
#         "daily_forecast": daily_forecast,
#         "total_forecast": round(total_forecast, 2),
#         "safety_stock": round(safety_stock, 2),
#         "forecast_with_buffer": round(total_forecast + safety_stock, 2),
#     }


# def get_forecast_from_state():
#     """Reads store_id and medicine_id from the shared state set by sell_app.py."""
#     if project_state.store_id is None or project_state.medicine_id is None:
#         raise ValueError("project_state is empty: no sale has been recorded yet.")
#     result = get_forecast(project_state.store_id, project_state.medicine_id)
#     project_state.forecast_medicine_units = result["total_forecast"]
#     project_state.buffer_stock = result["safety_stock"]
#     project_state.total_units_medicine = result["forecast_with_buffer"]
#     return result


# def main():
#     # TEST ONLY: simulate a sale. In the real pipeline, sell_app.py does this.
#     update_sale_state(store_id=1, medicine_id=1, quantity=2)

#     result = get_forecast_from_state()

#     print(f"Store {result['store_id']} | Medicine {result['medicine_id']}")
#     print(f"Forecast from: {result['forecast_from']} "
#           f"(window: {result['horizon_days']} days)")
#     print(result["daily_forecast"].to_string(index=False))
#     print("Forecast medicine units :", result["total_forecast"])
#     print("Buffer stock            :", result["safety_stock"])
#     print("Total medicine units    :", result["forecast_with_buffer"])


# if __name__ == "__main__":
#     main()