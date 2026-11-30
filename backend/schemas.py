"""Pydantic request and response schemas for the VPA inference API."""

from __future__ import annotations

import math
from typing import Any

from pydantic import BaseModel, ConfigDict, StrictInt, field_validator


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_version: str | None


class PredictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    brand: str
    car_model: str
    year: StrictInt
    km_driven: StrictInt
    engine: StrictInt
    max_power: float
    mileage: float
    seats: StrictInt
    fuel: str
    transmission: str
    seller_type: str
    owner: str

    @field_validator("max_power", "mileage", mode="before")
    @classmethod
    def _reject_bool_and_nonfinite(cls, value: Any) -> float:
        if isinstance(value, (bool, str)):
            raise ValueError("Numeric fields require an actual JSON number (strings and booleans are rejected).")
        try:
            num = float(value)
        except (TypeError, ValueError) as exc:
            raise ValueError("Value must be a valid finite number.") from exc
        if not math.isfinite(num):
            raise ValueError("Value must be finite (NaN/Inf not allowed).")
        return num

    @field_validator("brand", "car_model", "fuel", "transmission", "seller_type", "owner")
    @classmethod
    def _non_empty_str(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("Field must be a non-empty string.")
        return value


class PredictResponse(BaseModel):
    status: str
    predicted_price_inr: float
    model_version: str
    schema_version: str
    warnings: list[str]
