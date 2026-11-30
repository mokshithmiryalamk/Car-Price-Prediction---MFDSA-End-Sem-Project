"""Model loading, integrity verification, and exact 1,383-feature encoding for Model 8."""

from __future__ import annotations

import hashlib
import json
import math
import os
import warnings
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_BUNDLE_PATH = ROOT_DIR / "artifacts" / "model_bundle.joblib"
DEFAULT_METADATA_PATH = ROOT_DIR / "artifacts" / "model_metadata.json"
EXPECTED_FEATURE_COUNT = 1383
TRUSTED_DEFAULT_BUNDLE_SHA256 = (
    "829EE0C259838C265ABF3E08B7CF788C6C27B9FF45845E1A40C32E9D22817C22"
)


class ModelUnavailableError(RuntimeError):
    """Raised when the serialized model bundle is missing, corrupted, or invalid."""


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest().upper()


@dataclass
class LoadedModelState:
    model: Any
    feature_names: list[str]
    feature_index: dict[str, int]
    fixed_reference_year: int
    reference_categories: dict[str, str]
    brands: list[str]
    car_models: list[str]
    brand_to_models: dict[str, list[str]]
    supported_fuels: list[str]
    supported_seller_types: list[str]
    supported_transmissions: list[str]
    supported_owners: list[str]
    numeric_ranges: dict[str, dict[str, Any]]
    model_version: str
    schema_version: str
    historical_metrics: dict[str, float]
    reproduced_metrics: dict[str, float]
    unseen_in_train_brands: list[str]
    unseen_in_train_models: list[str]
    unseen_in_train_models_count: int


def load_verified_model(
    bundle_path: Path | None = None,
    metadata_path: Path | None = None,
    expected_sha256: str | None = None,
) -> LoadedModelState:
    b_path = bundle_path or Path(os.getenv("VPA_MODEL_PATH", str(DEFAULT_BUNDLE_PATH)))
    m_path = metadata_path or Path(os.getenv("VPA_METADATA_PATH", str(DEFAULT_METADATA_PATH)))

    if not b_path.is_file() or not m_path.is_file():
        raise ModelUnavailableError("Model artifact or metadata file is missing.")

    try:
        metadata = json.loads(m_path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise ModelUnavailableError("Model metadata is unreadable.") from exc

    is_default_bundle = bundle_path is None and not os.getenv("VPA_MODEL_PATH")
    meta_sha = str((metadata.get("artifact") or {}).get("sha256", "")).strip().upper()
    env_sha = (expected_sha256 or os.getenv("VPA_MODEL_SHA256", "")).strip().upper()

    if is_default_bundle and not expected_sha256 and not os.getenv("VPA_MODEL_SHA256"):
        target_sha = TRUSTED_DEFAULT_BUNDLE_SHA256
    else:
        target_sha = env_sha or meta_sha

    if not target_sha:
        raise ModelUnavailableError("Expected model SHA-256 is missing.")

    actual_sha = _sha256_file(b_path)
    if actual_sha != target_sha:
        raise ModelUnavailableError("Model artifact SHA-256 verification failed.")

    try:
        bundle = joblib.load(b_path)
    except Exception as exc:
        raise ModelUnavailableError("Failed to deserialize model bundle.") from exc

    if not isinstance(bundle, dict) or "model" not in bundle or "feature_names" not in bundle:
        raise ModelUnavailableError("Model bundle structure is invalid.")

    feature_names = bundle["feature_names"]
    if not isinstance(feature_names, list) or len(feature_names) != EXPECTED_FEATURE_COUNT:
        raise ModelUnavailableError("Model feature count mismatch.")

    if len(set(feature_names)) != len(feature_names):
        raise ModelUnavailableError("Duplicate feature names detected in model bundle.")

    meta_features = metadata.get("feature_names")
    if meta_features != feature_names:
        raise ModelUnavailableError("Model feature ordering does not match metadata.")

    model = bundle["model"]
    if not hasattr(model, "predict") or not hasattr(model, "coef_"):
        raise ModelUnavailableError("Deserialized estimator is invalid.")

    if len(model.coef_) != len(feature_names):
        raise ModelUnavailableError("Model coefficient dimension mismatch.")

    if hasattr(model, "feature_names_in_") and list(model.feature_names_in_) != feature_names:
        raise ModelUnavailableError("Estimator feature_names_in_ does not match feature_names.")

    required_keys = (
        "fixed_reference_year",
        "reference_categories",
        "brands",
        "car_models",
        "brand_to_models",
        "supported_fuels",
        "supported_seller_types",
        "supported_transmissions",
        "supported_owners",
        "numeric_ranges",
        "model_version",
        "schema_version",
    )
    for req_key in required_keys:
        if req_key not in bundle:
            raise ModelUnavailableError(f"Model bundle missing required field: {req_key}")

    if not isinstance(metadata.get("historical_metrics"), dict) or not isinstance(
        metadata.get("reproduced_metrics"), dict
    ):
        raise ModelUnavailableError("Metadata metrics structure is invalid.")

    feature_index = {name: idx for idx, name in enumerate(feature_names)}

    return LoadedModelState(
        model=model,
        feature_names=feature_names,
        feature_index=feature_index,
        fixed_reference_year=int(bundle["fixed_reference_year"]),
        reference_categories=dict(bundle["reference_categories"]),
        brands=list(bundle["brands"]),
        car_models=list(bundle["car_models"]),
        brand_to_models={k: list(v) for k, v in bundle["brand_to_models"].items()},
        supported_fuels=list(bundle["supported_fuels"]),
        supported_seller_types=list(bundle["supported_seller_types"]),
        supported_transmissions=list(bundle["supported_transmissions"]),
        supported_owners=list(bundle["supported_owners"]),
        numeric_ranges=dict(bundle["numeric_ranges"]),
        model_version=str(bundle["model_version"]),
        schema_version=str(bundle["schema_version"]),
        historical_metrics=dict(metadata["historical_metrics"]),
        reproduced_metrics=dict(metadata["reproduced_metrics"]),
        unseen_in_train_brands=list(metadata.get("unseen_in_train_brands", bundle.get("unseen_in_train_brands", []))),
        unseen_in_train_models=list(metadata.get("unseen_in_train_models", [])),
        unseen_in_train_models_count=int(
            metadata.get("unseen_in_train_models_count", bundle.get("unseen_in_train_models_count", 0))
        ),
    )


def build_feature_vector(state: LoadedModelState, payload: dict[str, Any]) -> np.ndarray:
    """Construct the exact 1,383-element feature vector in trained feature order."""
    year = int(payload["year"])
    denominator = state.fixed_reference_year - year + 1
    if denominator <= 0:
        raise ValueError("Invalid manufacturing year for km_per_year denominator.")

    km_driven = int(payload["km_driven"])
    km_per_year = km_driven / denominator

    vec = np.zeros((1, len(state.feature_names)), dtype=np.float64)
    idx = state.feature_index

    vec[0, idx["engine"]] = float(payload["engine"])
    vec[0, idx["max_power"]] = float(payload["max_power"])
    vec[0, idx["year"]] = float(year)
    vec[0, idx["km_driven"]] = float(km_driven)
    vec[0, idx["km_per_year"]] = float(km_per_year)
    vec[0, idx["mileage"]] = float(payload["mileage"])
    vec[0, idx["seats"]] = float(payload["seats"])

    # One-hot columns (reference categories naturally remain 0.0)
    categorical_candidates = [
        f"fuel_{payload['fuel']}",
        f"transmission_{payload['transmission']}",
        f"seller_type_{payload['seller_type']}",
        f"owner_{payload['owner']}",
        f"brand_{payload['brand']}",
        f"car_model_{payload['car_model']}",
    ]
    for col in categorical_candidates:
        if col in idx:
            vec[0, idx[col]] = 1.0

    return vec


def predict_price(state: LoadedModelState, payload: dict[str, Any]) -> tuple[float, list[str]]:
    vec = build_feature_vector(state, payload)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        raw_pred = float(state.model.predict(vec)[0])
    if not math.isfinite(raw_pred):
        raise ValueError("Model produced a non-finite prediction.")

    pred_warnings: list[str] = []
    if payload["brand"] in state.unseen_in_train_brands:
        pred_warnings.append(
            f"Brand '{payload['brand']}' had zero occurrences in the 80% training split; "
            "the model has no learned brand-specific coefficient for this selection."
        )
    if payload["car_model"] in state.unseen_in_train_models:
        pred_warnings.append(
            f"Vehicle variant '{payload['car_model']}' had zero occurrences in the 80% training split; "
            "the model has no learned variant-specific coefficient for this selection."
        )
    if raw_pred <= 0:
        pred_warnings.append(
            "Model 8 is an unconstrained ordinary least squares LinearRegression and produced a "
            "non-positive price estimate for this vehicle profile. The raw un-clamped prediction "
            "is preserved."
        )
    return raw_pred, pred_warnings
