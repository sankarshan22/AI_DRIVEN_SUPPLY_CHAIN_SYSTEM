import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd
import streamlit as st
import plotly.graph_objects as go
import joblib


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR.parent / "pharmacy_inventory.db"
MODEL_PATH = BASE_DIR / "global_demand_forecasting_model.pkl"

st.set_page_config(
    page_title="Pharmacy Demand Forecast",
    page_icon="💊",
    layout="wide",
)


@st.cache_resource
def load_model():
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            "Model file not found. Run all training cells in model.ipynb first."
        )
    return joblib.load(MODEL_PATH)


@st.cache_data
def load_data():
    with sqlite3.connect(DB_PATH) as connection:
        sales = pd.read_sql_query(
            """
            SELECT store_id, medicine_id, DATE(sale_date) AS sale_date,
                   SUM(quantity) AS demand
            FROM sales
            GROUP BY store_id, medicine_id, DATE(sale_date)
            ORDER BY store_id, medicine_id, sale_date
            """,
            connection,
        )
        medicines = pd.read_sql_query(
            """
            SELECT medicine_id, medicine_name, tablets_per_strip, unit_price
            FROM medicines
            ORDER BY medicine_id
            """,
            connection,
        )
        inventory = pd.read_sql_query(
            """
            SELECT store_id AS store_id, medicine_id, quantity, expiry_date
            FROM inventory
            """,
            connection,
        )

    sales["sale_date"] = pd.to_datetime(sales["sale_date"])
    inventory["expiry_date"] = pd.to_datetime(inventory["expiry_date"])

    dates = pd.date_range(sales["sale_date"].min(), sales["sale_date"].max(), freq="D")
    complete_index = pd.MultiIndex.from_product(
        [
            sorted(sales["store_id"].unique()),
            sorted(sales["medicine_id"].unique()),
            dates,
        ],
        names=["store_id", "medicine_id", "sale_date"],
    )

    daily = (
        sales.set_index(["store_id", "medicine_id", "sale_date"])
        .reindex(complete_index, fill_value=0)
        .reset_index()
        .sort_values(["store_id", "medicine_id", "sale_date"])
        .reset_index(drop=True)
    )
    daily["demand"] = daily["demand"].astype(float)

    groups = ["store_id", "medicine_id"]
    daily["day_of_week"] = daily["sale_date"].dt.dayofweek
    daily["month"] = daily["sale_date"].dt.month
    daily["is_weekend"] = (daily["day_of_week"] >= 5).astype(int)
    daily["group_mean"] = (
        daily.groupby(groups)["demand"]
        .transform(lambda series: series.shift(1).expanding().mean())
    )

    for lag in [1, 7, 14, 28]:
        daily[f"lag_{lag}"] = daily.groupby(groups)["demand"].shift(lag)

    for window in [7, 14, 28]:
        daily[f"rolling_{window}"] = (
            daily.groupby(groups)["demand"]
            .transform(
                lambda series: series.shift(1).rolling(
                    window=window, min_periods=1
                ).mean()
            )
        )

    for weekday in range(7):
        weekday_mask = daily["day_of_week"] == weekday
        daily.loc[weekday_mask, f"weekday_mean_{weekday}"] = (
            daily.loc[weekday_mask]
            .groupby(groups)["demand"]
            .transform(lambda series: series.shift(1).expanding().mean())
        )

    for weekday in range(7):
        column = f"weekday_mean_{weekday}"
        daily[column] = daily[column].fillna(daily["group_mean"])

    return daily.dropna(subset=["lag_28", "group_mean"]).reset_index(drop=True), medicines, inventory


def build_forecast(model_bundle, daily, store_id, medicine_id, start_date, horizon):
    model = model_bundle["model"]
    features = model_bundle["features"]
    categorical_features = model_bundle["categorical_features"]

    history = daily[
        (daily["store_id"] == store_id)
        & (daily["medicine_id"] == medicine_id)
        & (daily["sale_date"] <= start_date)
    ].copy()

    if history.empty:
        raise ValueError("No usable history exists before the selected date.")

    latest = history.iloc[-1]
    future_dates = pd.date_range(
        start=pd.Timestamp(start_date) + pd.Timedelta(days=1),
        periods=horizon,
        freq="D",
    )
    rows = []

    for step, future_date in enumerate(future_dates, start=1):
        rows.append(
            {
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
                "future_is_weekend": int(future_date.dayofweek >= 5),
                "future_weekday_mean": float(
                    latest[f"weekday_mean_{future_date.dayofweek}"]
                ),
            }
        )

    input_data = pd.DataFrame(rows)[features]
    for column in categorical_features:
        input_data[column] = input_data[column].astype(str)

    forecast = np.maximum(model.predict(input_data), 0)
    result = pd.DataFrame(
        {
            "forecast_date": future_dates,
            "predicted_demand": np.round(forecast, 2),
        }
    )

    actuals = daily[
        (daily["store_id"] == store_id)
        & (daily["medicine_id"] == medicine_id)
        & daily["sale_date"].isin(future_dates)
    ][["sale_date", "demand"]].rename(
        columns={"sale_date": "forecast_date", "demand": "actual_demand"}
    )

    return result.merge(actuals, on="forecast_date", how="left")


def get_stock(inventory, store_id, medicine_id, as_of_date):
    stock = inventory[
        (inventory["store_id"] == store_id)
        & (inventory["medicine_id"] == medicine_id)
        & (inventory["expiry_date"] >= pd.Timestamp(as_of_date))
    ]
    return float(stock["quantity"].sum())


st.title("Pharmacy Demand Forecast")
st.caption("Global CatBoost model for store-level medicine demand")

try:
    model_bundle = load_model()
    daily, medicines, inventory = load_data()
except Exception as error:
    st.error(str(error))
    st.stop()

min_date = daily["sale_date"].min().date()
last_data_date = daily["sale_date"].max().date()
latest_planning_date = last_data_date + pd.Timedelta(days=365)

with st.sidebar:
    st.header("Forecast inputs")
    store_id = st.selectbox(
        "Store",
        sorted(daily["store_id"].unique()),
        format_func=lambda value: f"Store {value}",
    )

    medicine_id = st.selectbox(
        "Medicine",
        medicines["medicine_id"].tolist(),
        format_func=lambda value: (
            medicines.loc[
                medicines["medicine_id"] == value, "medicine_name"
            ].iloc[0]
        ),
    )

    start_date = st.date_input(
        "Forecast from date",
        value=last_data_date,
        min_value=min_date,
        max_value=latest_planning_date,
        help=(
            "Choose any historical date for backtesting or a future date "
            "for planning."
        ),
    )
    horizon = st.slider("Forecast window (days)", 1, 30, 7)
    safety_buffer = st.slider("Safety stock buffer (%)", 0, 50, 10, 5)

try:
    forecast = build_forecast(
        model_bundle,
        daily,
        int(store_id),
        int(medicine_id),
        pd.Timestamp(start_date),
        horizon,
    )
except ValueError as error:
    st.error(str(error))
    st.stop()

medicine_name = medicines.loc[
    medicines["medicine_id"] == medicine_id, "medicine_name"
].iloc[0]
current_stock = get_stock(inventory, store_id, medicine_id, start_date)
total_forecast = float(forecast["predicted_demand"].sum())
safety_stock = total_forecast * safety_buffer / 100
recommended_quantity = max(0, np.ceil(total_forecast + safety_stock - current_stock))

metric_1, metric_2, metric_3, metric_4 = st.columns(4)
metric_1.metric("Medicine", medicine_name)
metric_2.metric("Expected demand", f"{total_forecast:.2f} units")
metric_3.metric("Usable stock", f"{current_stock:.1f} units")
metric_4.metric("Suggested replenishment", f"{recommended_quantity:.0f} units")

st.subheader("Daily forecast")
st.dataframe(
    forecast.style.format(
        {
            "predicted_demand": "{:.2f}",
            "actual_demand": "{:.2f}",
        }
    ),
    width="stretch",
    hide_index=True,
)

chart = go.Figure()
chart.add_trace(
    go.Scatter(
        x=forecast["forecast_date"],
        y=forecast["predicted_demand"],
        mode="lines+markers",
        name="Predicted demand",
    )
)

if forecast["actual_demand"].notna().any():
    chart.add_trace(
        go.Scatter(
            x=forecast["forecast_date"],
            y=forecast["actual_demand"],
            mode="lines+markers",
            name="Actual demand",
        )
    )
    actual_rows = forecast.dropna(subset=["actual_demand"])
    actual_mae = np.mean(
        np.abs(actual_rows["actual_demand"] - actual_rows["predicted_demand"])
    )
    st.info(f"Backtest MAE for the visible actual dates: {actual_mae:.3f} units")
else:
    st.info("Actual demand is not available yet for these future dates.")

chart.update_layout(
    title=f"Demand: Store {store_id} | {medicine_name}",
    xaxis_title="Date",
    yaxis_title="Quantity",
    hovermode="x unified",
)
st.plotly_chart(chart, width="stretch")

st.caption(
    "The replenishment estimate is a simple planning calculation: forecast demand "
    "+ safety buffer - usable non-expired stock. Supplier lead times and pending "
    "orders are not included yet."
)
