import { validatePredictResponse } from "../utils/validation";

const DEFAULT_TIMEOUT_MS = 60000;
const REQUIRED_NUMERIC_FIELDS = ["year", "km_driven", "engine", "max_power", "mileage", "seats"];

export function resolveApiBaseUrl(env = import.meta.env) {
  const raw = typeof env?.VITE_API_URL === "string" ? env.VITE_API_URL.trim() : "";
  if (env?.PROD) {
    if (!raw) {
      throw new ApiError(
        "Production backend URL (VITE_API_URL) is not configured.",
        { kind: "config" }
      );
    }
    if (!raw.startsWith("https://")) {
      throw new ApiError(
        "Production backend URL (VITE_API_URL) must use HTTPS.",
        { kind: "config" }
      );
    }
    if (raw.includes("localhost") || raw.includes("127.0.0.1")) {
      throw new ApiError(
        "Production backend URL (VITE_API_URL) cannot target localhost.",
        { kind: "config" }
      );
    }
    return raw.replace(/\/+$/, "");
  }
  return (raw || "http://127.0.0.1:8000").replace(/\/+$/, "");
}

export function getApiBaseUrlSafe() {
  try {
    return resolveApiBaseUrl();
  } catch {
    return "";
  }
}

export const API_BASE_URL = getApiBaseUrlSafe();

export class ApiError extends Error {
  constructor(message, { status = null, kind = "unknown", details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.kind = kind;
    this.details = details;
  }
}

async function requestJsonWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const externalSignal = options.signal;
  let timedOut = false;

  const onExternalAbort = () => controller.abort(externalSignal.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    let data;
    try {
      data = await response.json();
    } catch (jsonErr) {
      if (timedOut) {
        throw new ApiError(
          "Request timed out while reading backend response. If the Render Free backend was sleeping, wait a few seconds and retry.",
          { kind: "timeout" }
        );
      }
      if (jsonErr && jsonErr.name === "AbortError") {
        throw new ApiError("Request was superseded or cancelled.", { kind: "aborted" });
      }
      throw new ApiError("Backend returned an invalid JSON response.", {
        status: response.status,
        kind: "invalid_json",
      });
    }
    return { response, data };
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (timedOut) {
      throw new ApiError(
        "Request timed out (60s). If the Render Free backend was sleeping, wait a few seconds and retry.",
        { kind: "timeout" }
      );
    }
    if (err && err.name === "AbortError") {
      throw new ApiError("Request was superseded or cancelled.", { kind: "aborted" });
    }
    throw new ApiError(
      "Unable to reach the MOTORIQ inference backend. Confirm the FastAPI service is running.",
      { kind: "network" }
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export function validateMetadataContract(data) {
  if (!data || typeof data !== "object") return false;
  if (!Array.isArray(data.supported_brands) || data.supported_brands.length === 0) return false;
  if (!data.brand_to_models || typeof data.brand_to_models !== "object") return false;
  if (!Array.isArray(data.supported_fuels) || data.supported_fuels.length === 0) return false;
  if (!Array.isArray(data.supported_transmissions) || data.supported_transmissions.length === 0) {
    return false;
  }
  if (!Array.isArray(data.supported_seller_types) || data.supported_seller_types.length === 0) {
    return false;
  }
  if (!Array.isArray(data.supported_owners) || data.supported_owners.length === 0) return false;
  if (typeof data.fixed_reference_year !== "number" || !Number.isFinite(data.fixed_reference_year)) {
    return false;
  }
  if (typeof data.model_version !== "string" || !data.model_version) return false;
  if (typeof data.schema_version !== "string" || !data.schema_version) return false;
  if (!data.numeric_features || typeof data.numeric_features !== "object") return false;
  for (const field of REQUIRED_NUMERIC_FIELDS) {
    const def = data.numeric_features[field];
    if (
      !def ||
      typeof def.min !== "number" ||
      !Number.isFinite(def.min) ||
      typeof def.max !== "number" ||
      !Number.isFinite(def.max)
    ) {
      return false;
    }
  }
  if (data.category_support !== undefined && (data.category_support === null || typeof data.category_support !== "object")) {
    return false;
  }
  return true;
}

export async function fetchMetadata({ signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const baseUrl = resolveApiBaseUrl();
  const { response, data } = await requestJsonWithTimeout(
    `${baseUrl}/api/v1/metadata`,
    { method: "GET", headers: { Accept: "application/json" }, signal },
    timeoutMs
  );

  if (!response.ok) {
    if (response.status === 503) {
      throw new ApiError("Prediction model is currently unavailable on the backend (503).", {
        status: 503,
        kind: "unavailable",
      });
    }
    throw new ApiError(`Failed to load model metadata (HTTP ${response.status}).`, {
      status: response.status,
      kind: "http",
    });
  }

  if (!validateMetadataContract(data)) {
    throw new ApiError("Received incomplete or malformed model metadata from backend.", {
      status: response.status,
      kind: "invalid_schema",
    });
  }

  return data;
}

export async function submitPrediction(payload, { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const baseUrl = resolveApiBaseUrl();
  const { response, data } = await requestJsonWithTimeout(
    `${baseUrl}/api/v1/predict`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal,
    },
    timeoutMs
  );

  if (!response.ok) {
    if (response.status === 422) {
      const detailMsg = Array.isArray(data?.detail)
        ? data.detail.map((d) => d.msg).join(" ")
        : "Input validation failed (422).";
      throw new ApiError(detailMsg, {
        status: 422,
        kind: "validation",
        details: data?.detail ?? null,
      });
    }
    if (response.status === 413) {
      throw new ApiError("Request payload exceeds the 16 KB backend size limit (413).", {
        status: 413,
        kind: "payload_too_large",
      });
    }
    if (response.status === 503) {
      throw new ApiError("Prediction model is currently unavailable (503).", {
        status: 503,
        kind: "unavailable",
      });
    }
    throw new ApiError(`Inference request failed (HTTP ${response.status}).`, {
      status: response.status,
      kind: "http",
    });
  }

  if (!validatePredictResponse(data)) {
    throw new ApiError("Backend returned an unexpected prediction response format.", {
      status: response.status,
      kind: "invalid_schema",
    });
  }

  return data;
}
