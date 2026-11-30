import { validatePredictResponse } from "../utils/validation";

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const DEFAULT_TIMEOUT_MS = 25000;

export class ApiError extends Error {
  constructor(message, { status = null, kind = "unknown", details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.kind = kind;
    this.details = details;
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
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
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new ApiError(
        "Request timed out. If the Render Free backend was sleeping, wait a few seconds and retry.",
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

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    throw new ApiError("Backend returned an invalid JSON response.", {
      status: response.status,
      kind: "invalid_json",
    });
  }
}

export async function fetchMetadata({ signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/v1/metadata`,
    { method: "GET", headers: { Accept: "application/json" }, signal },
    timeoutMs
  );

  const data = await parseJsonSafe(response);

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

  if (
    !data ||
    !Array.isArray(data.supported_brands) ||
    !data.brand_to_models ||
    !data.numeric_features
  ) {
    throw new ApiError("Received incomplete model metadata from backend.", {
      status: response.status,
      kind: "invalid_schema",
    });
  }

  return data;
}

export async function submitPrediction(payload, { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/v1/predict`,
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

  const data = await parseJsonSafe(response);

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
