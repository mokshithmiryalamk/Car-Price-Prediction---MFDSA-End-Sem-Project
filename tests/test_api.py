"""Comprehensive pytest suite for VPA Model 8 serialization, validation, parity, and FastAPI API."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split

from backend.main import create_app
from backend.model_service import (
    DEFAULT_BUNDLE_PATH,
    DEFAULT_METADATA_PATH,
    ModelUnavailableError,
    build_feature_vector,
    load_verified_model,
)

ROOT_DIR = Path(__file__).resolve().parent.parent
DATASET_PATH = ROOT_DIR / "archive" / "Car details v3.csv"


@pytest.fixture(scope="module")
def model_state():
    return load_verified_model()


@pytest.fixture(scope="module")
def client(model_state):
    app = create_app(model_state=model_state)
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def held_out_samples(model_state):
    """Prepare the exact held-out split from Car details v3.csv for genuine parity testing."""
    df = pd.read_csv(DATASET_PATH)
    num_cols = df.select_dtypes(include="number").columns
    df[num_cols] = df[num_cols].fillna(df[num_cols].median())
    cat_cols = df.select_dtypes(include="object").columns
    for col in cat_cols:
        df[col] = df[col].fillna(df[col].mode()[0])
    df.drop_duplicates(inplace=True)
    df.reset_index(drop=True, inplace=True)

    df["mileage"] = pd.to_numeric(df["mileage"].str.replace(" kmpl", ""), errors="coerce")
    df["engine"] = pd.to_numeric(df["engine"].str.replace(" CC", ""), errors="coerce")
    df["max_power"] = pd.to_numeric(df["max_power"].str.replace(" bhp", ""), errors="coerce")
    num_cols = df.select_dtypes(include="number").columns
    df[num_cols] = df[num_cols].fillna(df[num_cols].median())

    df["km_per_year"] = df["km_driven"] / (2026 - df["year"] + 1)
    df["brand"] = df["name"].str.split().str[0]
    df["car_model"] = df["name"].str.split().str[1:4].str.join("_")

    df_enc = pd.get_dummies(
        df,
        columns=["fuel", "seller_type", "transmission", "owner", "brand", "car_model"],
        drop_first=True,
    )
    X = df_enc[model_state.feature_names]
    y = df_enc["selling_price"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    raw_test = df.loc[X_test.index].copy()
    direct_preds = model_state.model.predict(X_test)
    return X_train, X_test, y_train, y_test, raw_test, direct_preds


def _row_to_payload(row: pd.Series) -> dict:
    return {
        "brand": str(row["brand"]),
        "car_model": str(row["car_model"]),
        "year": int(row["year"]),
        "km_driven": int(row["km_driven"]),
        "engine": int(row["engine"]),
        "max_power": float(row["max_power"]),
        "mileage": float(row["mileage"]),
        "seats": int(row["seats"]),
        "fuel": str(row["fuel"]),
        "transmission": str(row["transmission"]),
        "seller_type": str(row["seller_type"]),
        "owner": str(row["owner"]),
    }


def test_health_ready(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data == {
        "status": "ok",
        "model_loaded": True,
        "model_version": "MOTORIQ_LinearRegression_Model8_v1",
    }


def test_health_and_predict_unavailable_when_model_missing():
    app = create_app(model_state=None)
    # Bypass lifespan auto-load by passing explicit None and testing directly
    with TestClient(app, raise_server_exceptions=False) as c:
        c.app.state.model_state = None
        h = c.get("/health")
        assert h.status_code == 503
        assert h.json()["model_loaded"] is False
        p = c.post(
            "/api/v1/predict",
            json={
                "brand": "Maruti",
                "car_model": "Swift_Dzire_VDI",
                "year": 2014,
                "km_driven": 145500,
                "engine": 1248,
                "max_power": 74.0,
                "mileage": 23.4,
                "seats": 5,
                "fuel": "Diesel",
                "transmission": "Manual",
                "seller_type": "Individual",
                "owner": "First Owner",
            },
        )
        assert p.status_code == 503


def test_corrupted_model_artifact_rejected(tmp_path):
    bad_bundle = tmp_path / "model_bundle.joblib"
    bad_bundle.write_bytes(b"corrupted-bytes")
    meta_copy = tmp_path / "model_metadata.json"
    shutil.copy(DEFAULT_METADATA_PATH, meta_copy)
    with pytest.raises(ModelUnavailableError, match="SHA-256"):
        load_verified_model(bundle_path=bad_bundle, metadata_path=meta_copy)


def test_incorrect_feature_ordering_rejected(tmp_path, model_state):
    bundle = joblib.load(DEFAULT_BUNDLE_PATH)
    bundle["feature_names"] = list(reversed(bundle["feature_names"]))
    bad_bundle = tmp_path / "bad_order.joblib"
    joblib.dump(bundle, bad_bundle)
    import hashlib

    sha = hashlib.sha256(bad_bundle.read_bytes()).hexdigest().upper()
    with pytest.raises(ModelUnavailableError, match="ordering"):
        load_verified_model(
            bundle_path=bad_bundle, metadata_path=DEFAULT_METADATA_PATH, expected_sha256=sha
        )


def test_duplicate_feature_names_rejected(tmp_path):
    bundle = joblib.load(DEFAULT_BUNDLE_PATH)
    bundle["feature_names"][1] = bundle["feature_names"][0]
    bad_bundle = tmp_path / "dup.joblib"
    joblib.dump(bundle, bad_bundle)
    import hashlib

    sha = hashlib.sha256(bad_bundle.read_bytes()).hexdigest().upper()
    with pytest.raises(ModelUnavailableError, match="Duplicate"):
        load_verified_model(
            bundle_path=bad_bundle, metadata_path=DEFAULT_METADATA_PATH, expected_sha256=sha
        )


def test_metadata_endpoint(client):
    resp = client.get("/api/v1/metadata")
    assert resp.status_code == 200
    data = resp.json()
    assert data["project_identity"]["brand"] == "MOTORIQ"
    assert data["fixed_reference_year"] == 2026
    assert data["feature_count"] == 1383
    assert len(data["supported_brands"]) == 32
    assert "Maruti" in data["supported_brands"]
    assert "Swift_Dzire_VDI" in data["brand_to_models"]["Maruti"]
    assert data["supported_fuels"] == ["CNG", "Diesel", "LPG", "Petrol"]
    assert data["supported_transmissions"] == ["Automatic", "Manual"]
    assert data["supported_seller_types"] == ["Dealer", "Individual", "Trustmark Dealer"]
    assert data["supported_owners"] == [
        "First Owner",
        "Fourth & Above Owner",
        "Second Owner",
        "Test Drive Car",
        "Third Owner",
    ]
    assert "selling_price" not in data["numeric_features"]


def test_feature_vector_dimensions_and_reference_encoding(model_state):
    ref_brand = model_state.reference_categories["brand"]
    ref_model = model_state.brand_to_models[ref_brand][0]
    payload = {
        "brand": ref_brand,
        "car_model": ref_model,
        "year": 2015,
        "km_driven": 60000,
        "engine": 1200,
        "max_power": 80.0,
        "mileage": 20.0,
        "seats": 5,
        "fuel": "CNG",
        "transmission": "Automatic",
        "seller_type": "Dealer",
        "owner": "First Owner",
    }
    vec = build_feature_vector(model_state, payload)
    assert vec.shape == (1, 1383)
    # Only the 7 numeric features should be non-zero for reference categories
    assert vec[0, model_state.feature_index["km_per_year"]] == pytest.approx(60000 / (2026 - 2015 + 1))
    dummy_slice = vec[0, 7:]
    if f"car_model_{ref_model}" in model_state.feature_index:
        assert np.sum(dummy_slice) == 1.0
    else:
        assert np.sum(dummy_slice) == 0.0


def test_serialization_parity_against_fresh_fit(model_state, held_out_samples):
    X_train, X_test, y_train, _, _, direct_preds = held_out_samples
    fresh = LinearRegression()
    fresh.fit(X_train, y_train)
    fresh_preds = fresh.predict(X_test)
    max_diff = float(np.max(np.abs(fresh_preds - direct_preds)))
    assert max_diff < 1e-2


def test_api_vs_direct_model_parity_held_out_rows(client, held_out_samples):
    _, _, _, _, raw_test, direct_preds = held_out_samples
    # Test 5 genuine held-out rows
    for pos in [0, 10, 50, 100, 250]:
        row = raw_test.iloc[pos]
        expected = float(direct_preds[pos])
        resp = client.post("/api/v1/predict", json=_row_to_payload(row))
        assert resp.status_code == 200
        body = resp.json()
        assert body["predicted_price_inr"] == pytest.approx(expected, rel=1e-9, abs=1e-4)


def test_genuine_negative_prediction_not_clamped(client, held_out_samples):
    _, _, _, _, raw_test, direct_preds = held_out_samples
    neg_indices = np.where(direct_preds < 0)[0]
    assert len(neg_indices) > 0
    pos = int(neg_indices[0])
    row = raw_test.iloc[pos]
    expected = float(direct_preds[pos])

    resp = client.post("/api/v1/predict", json=_row_to_payload(row))
    assert resp.status_code == 200
    body = resp.json()
    assert body["predicted_price_inr"] == pytest.approx(expected, rel=1e-9, abs=1e-4)
    assert body["predicted_price_inr"] < 0
    assert len(body["warnings"]) >= 1
    assert "non-positive" in body["warnings"][0].lower()


def test_synthetic_profiles_and_boundaries(client, model_state):
    # Boundary min & max valid inputs
    payload = {
        "brand": "Maruti",
        "car_model": "Swift_Dzire_VDI",
        "year": model_state.numeric_ranges["year"]["min"],
        "km_driven": model_state.numeric_ranges["km_driven"]["min"],
        "engine": model_state.numeric_ranges["engine"]["min"],
        "max_power": model_state.numeric_ranges["max_power"]["min"],
        "mileage": model_state.numeric_ranges["mileage"]["min"],
        "seats": model_state.numeric_ranges["seats"]["min"],
        "fuel": "Diesel",
        "transmission": "Manual",
        "seller_type": "Individual",
        "owner": "First Owner",
    }
    resp = client.post("/api/v1/predict", json=payload)
    assert resp.status_code == 200


@pytest.mark.parametrize(
    "override",
    [
        {"brand": "UnknownBrand"},
        {"brand": "Maruti", "car_model": "City_i_VTEC"},  # Invalid brand/model pairing
        {"fuel": "Electric"},
        {"transmission": "CVT"},
        {"seller_type": "Broker"},
        {"owner": "Fifth Owner"},
        {"year": 2015.5},
        {"year": 2030},
        {"seats": 5.5},
        {"max_power": True},
        {"max_power": "74.0"},
        {"mileage": "23.4"},
        {"unexpected_field": 123},
    ],
)
def test_invalid_inputs_rejected_422(client, override):
    base = {
        "brand": "Maruti",
        "car_model": "Swift_Dzire_VDI",
        "year": 2014,
        "km_driven": 145500,
        "engine": 1248,
        "max_power": 74.0,
        "mileage": 23.4,
        "seats": 5,
        "fuel": "Diesel",
        "transmission": "Manual",
        "seller_type": "Individual",
        "owner": "First Owner",
    }
    base.update(override)
    resp = client.post("/api/v1/predict", json=base)
    assert resp.status_code == 422
    assert "D:\\" not in resp.text


def test_nonfinite_and_missing_fields_rejected(client):
    # Missing field
    resp_missing = client.post("/api/v1/predict", json={"brand": "Maruti"})
    assert resp_missing.status_code == 422

    # Nonfinite raw JSON NaN
    resp_nan = client.post(
        "/api/v1/predict",
        content='{"brand":"Maruti","car_model":"Swift_Dzire_VDI","year":2014,"km_driven":145500,"engine":1248,"max_power":NaN,"mileage":23.4,"seats":5,"fuel":"Diesel","transmission":"Manual","seller_type":"Individual","owner":"First Owner"}',
        headers={"Content-Type": "application/json"},
    )
    assert resp_nan.status_code == 422


def test_request_body_size_limit(client):
    oversized = {"brand": "Maruti", "pad": "x" * 20000}
    resp = client.post("/api/v1/predict", json=oversized)
    assert resp.status_code == 413


def test_cors_headers(client):
    ok = client.options(
        "/api/v1/predict",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert ok.status_code == 200
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.options(
        "/api/v1/predict",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in blocked.headers


def test_streamed_oversized_body_and_cors_on_413(client):
    def gen():
        for _ in range(250):
            yield b'{"pad":"' + b"x" * 100 + b'"}'

    resp = client.post(
        "/api/v1/predict",
        content=gen(),
        headers={"Origin": "http://localhost:5173", "Content-Type": "application/json"},
    )
    assert resp.status_code == 413
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_rare_category_warning_for_unseen_train_variant(client, model_state):
    assert len(model_state.unseen_in_train_models) > 0
    rare_model = model_state.unseen_in_train_models[0]
    rare_brand = next(b for b, models in model_state.brand_to_models.items() if rare_model in models)
    resp = client.post(
        "/api/v1/predict",
        json={
            "brand": rare_brand,
            "car_model": rare_model,
            "year": 2015,
            "km_driven": 50000,
            "engine": 1200,
            "max_power": 80.0,
            "mileage": 18.0,
            "seats": 5,
            "fuel": "Petrol",
            "transmission": "Manual",
            "seller_type": "Individual",
            "owner": "First Owner",
        },
    )
    assert resp.status_code == 200
    warnings_text = " ".join(resp.json()["warnings"]).lower()
    assert "zero occurrences in the 80% training split" in warnings_text


def test_malformed_metadata_raises_model_unavailable(tmp_path):
    bad_meta = tmp_path / "bad_meta.json"
    bad_meta.write_text("{not-json", encoding="utf-8")
    with pytest.raises(ModelUnavailableError):
        load_verified_model(bundle_path=DEFAULT_BUNDLE_PATH, metadata_path=bad_meta)

