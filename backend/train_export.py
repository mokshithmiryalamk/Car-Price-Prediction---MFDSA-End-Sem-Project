"""Reproduce the exact original Model 8 LinearRegression from Vehicle_Price_Analysis.ipynb
and export the serialized model bundle and metadata without altering any ML or statistical logic.
"""

from __future__ import annotations

import hashlib
import json
import platform
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

ROOT_DIR = Path(__file__).resolve().parent.parent
DATASET_PATH = ROOT_DIR / "archive" / "Car details v3.csv"
ARTIFACTS_DIR = ROOT_DIR / "artifacts"
BUNDLE_PATH = ARTIFACTS_DIR / "model_bundle.joblib"
METADATA_PATH = ARTIFACTS_DIR / "model_metadata.json"

ACADEMIC_BASELINE_COMMIT = "31f5839e999591a7b94d1a45c0c4b5f1c0147195"
PROJECT_NAME = "MOTORIQ"
PROJECT_TITLE = "MOTORIQ — Vehicle Price Analysis & Prediction System"
PROJECT_TAGLINE = "Automotive Intelligence. Driven by Data."
ORIGINAL_ACADEMIC_TITLE = "Vehicle Price Analysis (MFDSA End-Sem Project)"
MODEL_VERSION = "MOTORIQ_LinearRegression_Model8_v1"
SCHEMA_VERSION = "1.0.0"
FIXED_REFERENCE_YEAR = 2026

HISTORICAL_METRICS = {
    "r2": 0.804025,
    "mae": 87968.939199,
    "mse": 42981525730.0,
    "rmse": 207319.863327,
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest().upper()


def reproduce_and_export() -> dict:
    if not DATASET_PATH.exists():
        raise FileNotFoundError(f"Dataset not found at {DATASET_PATH}")

    dataset_sha256 = sha256_file(DATASET_PATH)

    # 1. Load exact CSV
    df = pd.read_csv(DATASET_PATH)
    raw_rows, raw_cols = df.shape

    # 2. Identify numerical columns and impute missing values with median
    num_cols = df.select_dtypes(include="number").columns
    df[num_cols] = df[num_cols].fillna(df[num_cols].median())

    # 3. Impute missing object values with mode
    cat_cols = df.select_dtypes(include="object").columns
    for col in cat_cols:
        df[col] = df[col].fillna(df[col].mode()[0])

    # 4. Remove duplicates and reset index
    duplicates_removed = int(df.duplicated().sum())
    df.drop_duplicates(inplace=True)
    df.reset_index(drop=True, inplace=True)
    cleaned_rows, cleaned_cols = df.shape

    # 5. Strip unit strings and convert to numeric with errors='coerce'
    df["mileage"] = df["mileage"].str.replace(" kmpl", "")
    df["mileage"] = pd.to_numeric(df["mileage"], errors="coerce")
    df["engine"] = df["engine"].str.replace(" CC", "")
    df["engine"] = pd.to_numeric(df["engine"], errors="coerce")
    df["max_power"] = df["max_power"].str.replace(" bhp", "")
    df["max_power"] = pd.to_numeric(df["max_power"], errors="coerce")

    # 6. Repeat numerical median imputation after conversion
    num_cols = df.select_dtypes(include="number").columns
    df[num_cols] = df[num_cols].fillna(df[num_cols].median())

    # 7. Feature engineering (Cell 51)
    df_model = df.copy()
    df_model["km_per_year"] = df_model["km_driven"] / (
        FIXED_REFERENCE_YEAR - df_model["year"] + 1
    )
    df_model["brand"] = df_model["name"].str.split().str[0]
    df_model["car_model"] = df_model["name"].str.split().str[1:4].str.join("_")

    # Capture full vocabularies & valid brand/model pairings before get_dummies(drop_first=True)
    all_brands = sorted(df_model["brand"].unique().tolist())
    all_car_models = sorted(df_model["car_model"].unique().tolist())
    brand_to_models = (
        df_model.groupby("brand")["car_model"]
        .unique()
        .apply(lambda arr: sorted(arr.tolist()))
        .to_dict()
    )

    supported_fuels = sorted(df_model["fuel"].unique().tolist())
    supported_seller_types = sorted(df_model["seller_type"].unique().tolist())
    supported_transmissions = sorted(df_model["transmission"].unique().tolist())
    supported_owners = sorted(df_model["owner"].unique().tolist())

    reference_categories = {
        "fuel": supported_fuels[0],
        "seller_type": supported_seller_types[0],
        "transmission": supported_transmissions[0],
        "owner": supported_owners[0],
        "brand": all_brands[0],
        "car_model": all_car_models[0],
    }

    numeric_ranges = {
        "year": {
            "min": int(df_model["year"].min()),
            "max": int(df_model["year"].max()),
            "median": int(df_model["year"].median()),
            "dtype": "int",
            "unit": "year",
        },
        "km_driven": {
            "min": int(df_model["km_driven"].min()),
            "max": int(df_model["km_driven"].max()),
            "median": int(df_model["km_driven"].median()),
            "dtype": "int",
            "unit": "km",
        },
        "engine": {
            "min": int(df_model["engine"].min()),
            "max": int(df_model["engine"].max()),
            "median": int(df_model["engine"].median()),
            "dtype": "int",
            "unit": "CC",
        },
        "max_power": {
            "min": float(df_model["max_power"].min()),
            "max": float(df_model["max_power"].max()),
            "median": float(df_model["max_power"].median()),
            "dtype": "float",
            "unit": "bhp",
        },
        "mileage": {
            "min": float(df_model["mileage"].min()),
            "max": float(df_model["mileage"].max()),
            "median": float(df_model["mileage"].median()),
            "dtype": "float",
            "unit": "kmpl",
        },
        "seats": {
            "min": int(df_model["seats"].min()),
            "max": int(df_model["seats"].max()),
            "median": int(df_model["seats"].median()),
            "dtype": "int",
            "unit": "seats",
        },
    }

    # 8. Categorical encoding (Cell 51)
    categorical_cols = [
        "fuel",
        "seller_type",
        "transmission",
        "owner",
        "brand",
        "car_model",
    ]
    df_model = pd.get_dummies(df_model, columns=categorical_cols, drop_first=True)

    brand_cols = [col for col in df_model.columns if col.startswith("brand_")]
    model_cols = [col for col in df_model.columns if col.startswith("car_model_")]

    # 9. Exact Model 8 feature ordering (Cell 52)
    best_features = [
        "engine",
        "max_power",
        "year",
        "km_driven",
        "km_per_year",
        "mileage",
        "seats",
        "fuel_Diesel",
        "fuel_LPG",
        "fuel_Petrol",
        "transmission_Manual",
        "seller_type_Individual",
        "seller_type_Trustmark Dealer",
        "owner_Fourth & Above Owner",
        "owner_Second Owner",
        "owner_Test Drive Car",
        "owner_Third Owner",
    ] + brand_cols + model_cols

    assert len(best_features) == 1383, f"Expected 1383 features, got {len(best_features)}"
    assert len(set(best_features)) == len(best_features), "Duplicate features detected"

    # 10. Train/test split and fit (Cell 60)
    X = df_model[best_features]
    y = df_model["selling_price"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    best_model = LinearRegression()
    best_model.fit(X_train, y_train)
    y_pred = best_model.predict(X_test)

    mae = float(mean_absolute_error(y_test, y_pred))
    mse = float(mean_squared_error(y_test, y_pred))
    rmse = float(np.sqrt(mse))
    r2 = float(r2_score(y_test, y_pred))

    negative_test_predictions = int((y_pred < 0).sum())
    min_test_prediction = float(y_pred.min())
    max_test_prediction = float(y_pred.max())

    # Check rare variants absent from X_train
    unseen_in_train_models = [
        col.replace("car_model_", "", 1)
        for col in model_cols
        if int(X_train[col].sum()) == 0
    ]
    unseen_in_train_brands = [
        col.replace("brand_", "", 1)
        for col in brand_cols
        if int(X_train[col].sum()) == 0
    ]

    # 11. Serialize bundle & verify parity
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    bundle = {
        "model": best_model,
        "feature_names": best_features,
        "fixed_reference_year": FIXED_REFERENCE_YEAR,
        "reference_categories": reference_categories,
        "brands": all_brands,
        "car_models": all_car_models,
        "brand_to_models": brand_to_models,
        "supported_fuels": supported_fuels,
        "supported_seller_types": supported_seller_types,
        "supported_transmissions": supported_transmissions,
        "supported_owners": supported_owners,
        "numeric_ranges": numeric_ranges,
        "unseen_in_train_brands": unseen_in_train_brands,
        "unseen_in_train_models_count": len(unseen_in_train_models),
        "model_version": MODEL_VERSION,
        "schema_version": SCHEMA_VERSION,
    }
    joblib.dump(bundle, BUNDLE_PATH, compress=3)

    bundle_sha256 = sha256_file(BUNDLE_PATH)
    bundle_size_bytes = BUNDLE_PATH.stat().st_size

    # Reload and verify full held-out set parity
    loaded_bundle = joblib.load(BUNDLE_PATH)
    y_pred_loaded = loaded_bundle["model"].predict(X_test[loaded_bundle["feature_names"]])
    max_abs_parity_diff = float(np.max(np.abs(y_pred - y_pred_loaded)))

    metadata = {
        "project_name": PROJECT_NAME,
        "project_title": PROJECT_TITLE,
        "tagline": PROJECT_TAGLINE,
        "original_academic_project_title": ORIGINAL_ACADEMIC_TITLE,
        "academic_baseline_commit": ACADEMIC_BASELINE_COMMIT,
        "dataset_path": "archive/Car details v3.csv",
        "dataset_sha256": dataset_sha256,
        "raw_shape": [raw_rows, raw_cols],
        "cleaned_shape": [cleaned_rows, cleaned_cols],
        "duplicates_removed": duplicates_removed,
        "model_name": "Model 8 (Full Model + Brand + Vehicle Model)",
        "model_version": MODEL_VERSION,
        "schema_version": SCHEMA_VERSION,
        "algorithm": "sklearn.linear_model.LinearRegression",
        "algorithm_params": best_model.get_params(),
        "fixed_reference_year": FIXED_REFERENCE_YEAR,
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "feature_count": len(best_features),
        "brand_feature_count": len(brand_cols),
        "car_model_feature_count": len(model_cols),
        "feature_names": best_features,
        "reference_categories": reference_categories,
        "brands": all_brands,
        "car_models": all_car_models,
        "brand_to_models": brand_to_models,
        "supported_fuels": supported_fuels,
        "supported_seller_types": supported_seller_types,
        "supported_transmissions": supported_transmissions,
        "supported_owners": supported_owners,
        "numeric_ranges": numeric_ranges,
        "unseen_in_train_brands": unseen_in_train_brands,
        "unseen_in_train_models_count": len(unseen_in_train_models),
        "unseen_in_train_models": unseen_in_train_models,
        "historical_metrics": HISTORICAL_METRICS,
        "reproduced_metrics": {
            "r2": r2,
            "mae": mae,
            "mse": mse,
            "rmse": rmse,
        },
        "test_prediction_diagnostics": {
            "negative_count": negative_test_predictions,
            "min_prediction": min_test_prediction,
            "max_prediction": max_test_prediction,
        },
        "serialization_parity_max_abs_diff": max_abs_parity_diff,
        "artifact": {
            "filename": "artifacts/model_bundle.joblib",
            "size_bytes": bundle_size_bytes,
            "sha256": bundle_sha256,
        },
        "environment": {
            "python_version": platform.python_version(),
            "platform": platform.platform(),
            "pandas_version": pd.__version__,
            "numpy_version": np.__version__,
            "scikit_learn_version": sklearn.__version__,
            "joblib_version": joblib.__version__,
        },
    }

    with METADATA_PATH.open("w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print("=== MODEL 8 REPRODUCTION & EXPORT COMPLETE ===")
    print(f"Train samples: {len(X_train)}, Test samples: {len(X_test)}")
    print(f"Features: {len(best_features)} (17 base + {len(brand_cols)} brand + {len(model_cols)} car_model)")
    print(f"Reproduced R2:   {r2:.6f} (Historical: {HISTORICAL_METRICS['r2']:.6f})")
    print(f"Reproduced MAE:  {mae:.6f} (Historical: {HISTORICAL_METRICS['mae']:.6f})")
    print(f"Reproduced MSE:  {mse:.2f} (Historical: {HISTORICAL_METRICS['mse']:.2f})")
    print(f"Reproduced RMSE: {rmse:.6f} (Historical: {HISTORICAL_METRICS['rmse']:.6f})")
    print(f"Negative test predictions: {negative_test_predictions} (min={min_test_prediction:.2f})")
    print(f"Unseen in train: {len(unseen_in_train_brands)} brands, {len(unseen_in_train_models)} car_models")
    print(f"Bundle size: {bundle_size_bytes} bytes, SHA-256: {bundle_sha256}")
    print(f"Serialization parity max abs diff: {max_abs_parity_diff:.12e}")
    return metadata


if __name__ == "__main__":
    reproduce_and_export()
