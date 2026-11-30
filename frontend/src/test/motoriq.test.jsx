import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import {
  fetchMetadata,
  resolveApiBaseUrl,
  submitPrediction,
  validateMetadataContract,
} from "../services/api";
import { formatInr, formatLakh, formatModelLabel } from "../utils/formatters";
import {
  buildPredictPayload,
  createEmptyForm,
  formFromPayload,
  validateForm,
  validatePredictResponse,
} from "../utils/validation";

const MOCK_METADATA = {
  project_identity: {
    brand: "MOTORIQ",
    title: "MOTORIQ — Vehicle Price Analysis & Prediction System",
    tagline: "Automotive Intelligence. Driven by Data.",
  },
  model_version: "MOTORIQ_LinearRegression_Model8_v1",
  schema_version: "1.0.0",
  fixed_reference_year: 2026,
  feature_count: 1383,
  supported_brands: ["Honda", "Hyundai", "Maruti"],
  brand_to_models: {
    Honda: ["City_i_VTEC"],
    Hyundai: ["i20_Sportz_1.2"],
    Maruti: ["Swift_Dzire_VDI", "Alto_800_LXI"],
  },
  supported_fuels: ["CNG", "Diesel", "LPG", "Petrol"],
  supported_transmissions: ["Automatic", "Manual"],
  supported_seller_types: ["Dealer", "Individual", "Trustmark Dealer"],
  supported_owners: [
    "First Owner",
    "Fourth & Above Owner",
    "Second Owner",
    "Test Drive Car",
    "Third Owner",
  ],
  numeric_features: {
    year: { min: 1983, max: 2020, median: 2014, dtype: "int", unit: "year" },
    km_driven: { min: 1, max: 2360457, median: 70000, dtype: "int", unit: "km" },
    engine: { min: 624, max: 3604, median: 1248, dtype: "int", unit: "CC" },
    max_power: { min: 0.0, max: 400.0, median: 81.8, dtype: "float", unit: "bhp" },
    mileage: { min: 0.0, max: 42.0, median: 19.16, dtype: "float", unit: "kmpl" },
    seats: { min: 2, max: 14, median: 5, dtype: "int", unit: "seats" },
  },
  historical_metrics: { r2: 0.804025, mae: 87968.939199, rmse: 207319.863327 },
  reproduced_metrics: { r2: 0.804025, mae: 87968.939199, rmse: 207319.863327 },
  category_support: {
    unseen_in_train_brands: [],
    unseen_in_train_models: ["Alto_800_LXI"],
    unseen_in_train_models_count: 1,
  },
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Formatters", () => {
  it("formats positive and negative INR and Lakh values", () => {
    expect(formatInr(486538.3)).toBe("₹4,86,538");
    expect(formatInr(-510575.37)).toBe("-₹5,10,575");
    expect(formatLakh(486538.3)).toBe("Approx. 4.87 Lakh");
    expect(formatModelLabel("Swift_Dzire_VDI")).toBe("Swift Dzire VDI");
  });
});

describe("Validation and Payload Construction", () => {
  it("validates required fields, integer constraints, bounds, and brand/model pairings", () => {
    const emptyRes = validateForm(createEmptyForm(), MOCK_METADATA);
    expect(emptyRes.valid).toBe(false);
    expect(emptyRes.errors.brand).toBeTruthy();

    const validForm = formFromPayload({
      brand: "Maruti",
      car_model: "Swift_Dzire_VDI",
      year: 2014,
      km_driven: 145500,
      engine: 1248,
      max_power: 74.0,
      mileage: 23.4,
      seats: 5,
      fuel: "Diesel",
      transmission: "Manual",
      seller_type: "Individual",
      owner: "First Owner",
    });
    expect(validateForm(validForm, MOCK_METADATA).valid).toBe(true);
    expect(buildPredictPayload(validForm)).toEqual({
      brand: "Maruti",
      car_model: "Swift_Dzire_VDI",
      year: 2014,
      km_driven: 145500,
      engine: 1248,
      max_power: 74.0,
      mileage: 23.4,
      seats: 5,
      fuel: "Diesel",
      transmission: "Manual",
      seller_type: "Individual",
      owner: "First Owner",
    });

    const badYear = { ...validForm, year: "2014.5" };
    expect(validateForm(badYear, MOCK_METADATA).valid).toBe(false);

    const badPairing = { ...validForm, car_model: "City_i_VTEC" };
    expect(validateForm(badPairing, MOCK_METADATA).valid).toBe(false);
  });

  it("validates prediction response structure", () => {
    expect(
      validatePredictResponse({
        status: "ok",
        predicted_price_inr: 486538.3,
        model_version: "MOTORIQ_LinearRegression_Model8_v1",
        schema_version: "1.0.0",
        warnings: [],
      })
    ).toBe(true);
    expect(validatePredictResponse({ status: "ok", predicted_price_inr: NaN })).toBe(false);
  });
});

describe("MOTORIQ App Integration", () => {
  it("handles metadata failure and manual retry, then renders dependent selectors and prediction", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => MOCK_METADATA,
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: "ok",
          predicted_price_inr: -125000.5,
          model_version: "MOTORIQ_LinearRegression_Model8_v1",
          schema_version: "1.0.0",
          warnings: [
            "Model 8 is an unconstrained ordinary least squares LinearRegression and produced a non-positive price estimate for this vehicle profile. The raw un-clamped prediction is preserved.",
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Live prediction backend unavailable/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Retry Connection/i }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Maruti Swift Dzire VDI — 2014/i })).toBeInTheDocument();
    });

    // Load example profile and submit negative prediction
    fireEvent.click(screen.getByRole("button", { name: /Maruti Swift Dzire VDI — 2014/i }));
    fireEvent.click(screen.getByRole("button", { name: /Estimate Vehicle Price/i }));

    await waitFor(() => {
      expect(screen.getByText("-₹1,25,000")).toBeInTheDocument();
      expect(screen.getByText(/Non-Positive Model Output/i)).toBeInTheDocument();
    });

    // Editing form invalidates stale prediction
    const yearInput = screen.getByLabelText(/Manufacturing Year/i);
    fireEvent.change(yearInput, { target: { value: "2015" } });
    expect(screen.queryByText("-₹1,25,000")).not.toBeInTheDocument();
  });
});

describe("Production API Configuration and Error Handling", () => {
  it("enforces HTTPS non-localhost VITE_API_URL in production", () => {
    expect(() => resolveApiBaseUrl({ PROD: true, VITE_API_URL: "" })).toThrow(/not configured/i);
    expect(() =>
      resolveApiBaseUrl({ PROD: true, VITE_API_URL: "http://motoriq-backend.onrender.com" })
    ).toThrow(/HTTPS/i);
    expect(() =>
      resolveApiBaseUrl({ PROD: true, VITE_API_URL: "https://localhost:8000" })
    ).toThrow(/localhost/i);
    expect(
      resolveApiBaseUrl({ PROD: true, VITE_API_URL: "https://motoriq-backend.onrender.com/" })
    ).toBe("https://motoriq-backend.onrender.com");
  });

  it("rejects incomplete metadata contracts", () => {
    expect(validateMetadataContract(MOCK_METADATA)).toBe(true);
    expect(validateMetadataContract({ supported_brands: ["Maruti"] })).toBe(false);
  });

  it("handles HTTP 500 and invalid JSON cleanly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ detail: "Internal error" }),
      })
    );
    await expect(submitPrediction({ brand: "Maruti" })).rejects.toThrow(/HTTP 500/i);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError("Unexpected token");
        },
      })
    );
    await expect(fetchMetadata()).rejects.toThrow(/invalid JSON/i);
  });
});
