"""Stateless FastAPI inference service for Vehicle Price Analysis (Model 8)."""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.model_service import (
    LoadedModelState,
    ModelUnavailableError,
    load_verified_model,
    predict_price,
)
from backend.schemas import HealthResponse, PredictRequest, PredictResponse

MAX_REQUEST_BODY_BYTES = 16 * 1024  # 16 KB


class MaxBodySizeMiddleware:
    """Pure ASGI request-body size limiter (avoids BaseHTTPMiddleware body deadlocks)."""

    def __init__(self, app: Any, max_bytes: int = MAX_REQUEST_BODY_BYTES) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {k.lower(): v for k, v in scope.get("headers", [])}
        content_length = headers.get(b"content-length")
        if content_length is not None:
            try:
                if int(content_length) > self.max_bytes:
                    await self._send_413(send)
                    return
            except ValueError:
                pass

        received_chunks: list[bytes] = []
        received_bytes = 0
        more_body = True

        while more_body:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            if message["type"] == "http.request":
                chunk = message.get("body", b"")
                received_bytes += len(chunk)
                if received_bytes > self.max_bytes:
                    await self._send_413(send)
                    return
                if chunk:
                    received_chunks.append(chunk)
                more_body = message.get("more_body", False)

        full_body = b"".join(received_chunks)
        body_sent = False

        async def replay_receive() -> dict[str, Any]:
            nonlocal body_sent
            if not body_sent:
                body_sent = True
                return {"type": "http.request", "body": full_body, "more_body": False}
            return await receive()

        await self.app(scope, replay_receive, send)

    @staticmethod
    async def _send_413(send: Any) -> None:
        body = b'{"detail":"Request body exceeds maximum allowed size."}'
        await send(
            {
                "type": "http.response.start",
                "status": 413,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(body)).encode("ascii")),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})


class _PayloadTooLargeError(Exception):
    pass


def _get_allowed_origins() -> list[str]:
    raw = os.getenv(
        "VPA_ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def create_app(model_state: LoadedModelState | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        if getattr(app_instance.state, "model_state", None) is None:
            try:
                app_instance.state.model_state = load_verified_model()
            except ModelUnavailableError:
                app_instance.state.model_state = None
        yield

    app = FastAPI(
        title="MOTORIQ — Vehicle Price Prediction API",
        version="1.0.0",
        description=(
            "Stateless vehicle selling price inference API powered by the original Model 8 "
            "Linear Regression implementation, with validated vehicle inputs and reproducible "
            "academic research metadata."
        ),
        lifespan=lifespan,
    )
    app.state.model_state = model_state

    app.add_middleware(MaxBodySizeMiddleware, max_bytes=MAX_REQUEST_BODY_BYTES)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_get_allowed_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        safe_errors = [
            {
                "loc": [str(part) for part in err.get("loc", [])],
                "msg": err.get("msg", "Invalid input."),
                "type": err.get("type", "value_error"),
            }
            for err in exc.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": safe_errors})

    def _require_model(request: Request) -> LoadedModelState:
        state: LoadedModelState | None = getattr(request.app.state, "model_state", None)
        if state is None:
            raise HTTPException(status_code=503, detail="Prediction model is unavailable.")
        return state

    @app.get("/health", response_model=HealthResponse)
    async def health(request: Request) -> JSONResponse:
        state: LoadedModelState | None = getattr(request.app.state, "model_state", None)
        if state is None:
            return JSONResponse(
                status_code=503,
                content={
                    "status": "unavailable",
                    "model_loaded": False,
                    "model_version": None,
                },
            )
        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "model_loaded": True,
                "model_version": state.model_version,
            },
        )

    @app.get("/api/v1/metadata")
    async def get_metadata(request: Request) -> dict[str, Any]:
        state = _require_model(request)
        return {
            "project_identity": {
                "brand": "MOTORIQ",
                "title": "MOTORIQ — Vehicle Price Analysis & Prediction System",
                "tagline": "Automotive Intelligence. Driven by Data.",
                "disclaimer": (
                    "MOTORIQ is an educational regression demonstration based on historical data, "
                    "not a certified vehicle appraisal or current-market valuation service."
                ),
            },
            "model_version": state.model_version,
            "schema_version": state.schema_version,
            "fixed_reference_year": state.fixed_reference_year,
            "feature_count": len(state.feature_names),
            "supported_brands": state.brands,
            "brand_to_models": state.brand_to_models,
            "supported_fuels": state.supported_fuels,
            "supported_transmissions": state.supported_transmissions,
            "supported_seller_types": state.supported_seller_types,
            "supported_owners": state.supported_owners,
            "numeric_features": state.numeric_ranges,
            "historical_metrics": state.historical_metrics,
            "reproduced_metrics": state.reproduced_metrics,
            "category_support": {
                "unseen_in_train_brands": state.unseen_in_train_brands,
                "unseen_in_train_models": state.unseen_in_train_models,
                "unseen_in_train_models_count": state.unseen_in_train_models_count,
                "note": "Rare variants absent from the 80% training split receive zero weight for their variant dummy column.",
            },
            "limitations": [
                "Model 8 is an unconstrained OLS LinearRegression and may return negative estimates for out-of-distribution profiles.",
                "Original preprocessing stripped ' kmpl' from mileage, coercing CNG/LPG ' km/kg' entries to NaN before median imputation.",
                "Usage intensity (km_per_year) uses the fixed academic reference year 2026.",
            ],
        }

    @app.post("/api/v1/predict", response_model=PredictResponse)
    async def predict(request: Request, body: PredictRequest) -> PredictResponse:
        state = _require_model(request)
        errors: list[dict[str, Any]] = []

        if body.brand not in state.brand_to_models:
            errors.append({"loc": ["body", "brand"], "msg": "Unsupported brand.", "type": "value_error"})
        elif body.car_model not in state.brand_to_models[body.brand]:
            errors.append(
                {
                    "loc": ["body", "car_model"],
                    "msg": "Unsupported vehicle model for the selected brand.",
                    "type": "value_error",
                }
            )

        if body.fuel not in state.supported_fuels:
            errors.append({"loc": ["body", "fuel"], "msg": "Unsupported fuel type.", "type": "value_error"})
        if body.transmission not in state.supported_transmissions:
            errors.append(
                {
                    "loc": ["body", "transmission"],
                    "msg": "Unsupported transmission type.",
                    "type": "value_error",
                }
            )
        if body.seller_type not in state.supported_seller_types:
            errors.append(
                {
                    "loc": ["body", "seller_type"],
                    "msg": "Unsupported seller type.",
                    "type": "value_error",
                }
            )
        if body.owner not in state.supported_owners:
            errors.append(
                {
                    "loc": ["body", "owner"],
                    "msg": "Unsupported owner category.",
                    "type": "value_error",
                }
            )

        numeric_values = {
            "year": body.year,
            "km_driven": body.km_driven,
            "engine": body.engine,
            "max_power": body.max_power,
            "mileage": body.mileage,
            "seats": body.seats,
        }
        for field_name, val in numeric_values.items():
            bounds = state.numeric_ranges[field_name]
            if val < bounds["min"] or val > bounds["max"]:
                errors.append(
                    {
                        "loc": ["body", field_name],
                        "msg": f"Value must be between {bounds['min']} and {bounds['max']} ({bounds['unit']}).",
                        "type": "value_error",
                    }
                )

        if (state.fixed_reference_year - body.year + 1) <= 0:
            errors.append(
                {
                    "loc": ["body", "year"],
                    "msg": "Manufacturing year produces an invalid km_per_year denominator.",
                    "type": "value_error",
                }
            )

        if errors:
            raise HTTPException(status_code=422, detail=errors)

        try:
            raw_pred, warnings = predict_price(state, body.model_dump())
        except ValueError as exc:
            raise HTTPException(status_code=500, detail="Inference failed to produce a valid result.") from exc

        return PredictResponse(
            status="ok",
            predicted_price_inr=raw_pred,
            model_version=state.model_version,
            schema_version=state.schema_version,
            warnings=warnings,
        )

    return app


app = create_app()
