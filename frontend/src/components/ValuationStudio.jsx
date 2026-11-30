import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Gauge,
  Info,
  RefreshCw,
  RotateCcw,
  Terminal,
} from "lucide-react";
import { EXAMPLE_PROFILES } from "../data/researchData";
import { API_BASE_URL, submitPrediction } from "../services/api";
import { formatInr, formatLakh, formatModelLabel } from "../utils/formatters";
import {
  buildPredictPayload,
  createEmptyForm,
  formFromPayload,
  validateForm,
} from "../utils/validation";
import { SearchableSelect } from "./SearchableSelect";

export function ValuationStudio({
  metadata,
  metadataLoading,
  metadataError,
  onRetryMetadata,
}) {
  const [form, setForm] = useState(createEmptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [predictionResult, setPredictionResult] = useState(null);
  const [lastRequestPayload, setLastRequestPayload] = useState(null);
  const [lastHttpStatus, setLastHttpStatus] = useState(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [copiedReq, setCopiedReq] = useState(false);

  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef(null);

  const invalidatePrediction = () => {
    requestSeqRef.current += 1;
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    setSubmitting(false);
    setPredictionResult(null);
    setSubmitError(null);
    setLastHttpStatus(null);
  };

  const updateField = (field, value) => {
    invalidatePrediction();
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setForm((prev) => {
      if (field === "brand") {
        const nextModels = metadata?.brand_to_models?.[value] || [];
        const keepModel = nextModels.includes(prev.car_model) ? prev.car_model : "";
        return { ...prev, brand: value, car_model: keepModel };
      }
      return { ...prev, [field]: value };
    });
  };

  const handleLoadExample = (profile) => {
    invalidatePrediction();
    setFieldErrors({});
    setForm(formFromPayload(profile.payload));
  };

  const handleReset = () => {
    invalidatePrediction();
    setFieldErrors({});
    setForm(createEmptyForm());
    setLastRequestPayload(null);
  };

  const availableModels = useMemo(() => {
    if (!metadata || !form.brand) return [];
    return metadata.brand_to_models[form.brand] || [];
  }, [metadata, form.brand]);

  const derivedKmPerYear = useMemo(() => {
    if (!metadata) return null;
    const yr = Number(form.year);
    const km = Number(form.km_driven);
    if (!Number.isInteger(yr) || !Number.isInteger(km) || km <= 0) return null;
    const denom = metadata.fixed_reference_year - yr + 1;
    if (denom <= 0) return null;
    return Math.round(km / denom);
  }, [form.year, form.km_driven, metadata]);

  const rareCategoryNotices = useMemo(() => {
    const notices = [];
    const support = metadata?.category_support;
    if (!support) return notices;
    if (form.brand && support.unseen_in_train_brands?.includes(form.brand)) {
      notices.push(
        `Brand "${form.brand}" had zero occurrences in the 80% training split; Model 8 has no learned brand-specific coefficient for it.`
      );
    }
    if (form.car_model && support.unseen_in_train_models?.includes(form.car_model)) {
      notices.push(
        `Variant "${formatModelLabel(form.car_model)}" had zero occurrences in the 80% training split; Model 8 has no learned variant-specific coefficient for it.`
      );
    }
    return notices;
  }, [form.brand, form.car_model, metadata]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !metadata) return;

    const { valid, errors } = validateForm(form, metadata);
    if (!valid) {
      setFieldErrors(errors);
      setSubmitError("Please resolve the highlighted input validation errors.");
      return;
    }

    const payload = buildPredictPayload(form);
    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;

    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setSubmitting(true);
    setSubmitError(null);
    setPredictionResult(null);
    setLastRequestPayload(payload);
    setLastHttpStatus(null);

    try {
      const responseData = await submitPrediction(payload, { signal: controller.signal });
      if (requestSeqRef.current !== seq) {
        return;
      }
      setPredictionResult(responseData);
      setLastHttpStatus(200);
    } catch (err) {
      if (requestSeqRef.current !== seq || err?.kind === "aborted") {
        return;
      }
      setLastHttpStatus(err?.status ?? "ERR");
      setSubmitError(err?.message || "Prediction request failed.");
    } finally {
      if (requestSeqRef.current === seq) {
        setSubmitting(false);
        activeAbortRef.current = null;
      }
    }
  };

  const handleCopyRequest = async () => {
    const payloadToCopy = lastRequestPayload || (metadata ? buildPredictPayload(form) : form);
    try {
      await navigator.clipboard.writeText(JSON.stringify(payloadToCopy, null, 2));
      setCopiedReq(true);
      setTimeout(() => setCopiedReq(false), 1800);
    } catch {
      setCopiedReq(false);
    }
  };

  const numDefs = metadata?.numeric_features || {};

  return (
    <section
      id="valuation-studio"
      className="section-block"
      aria-labelledby="valuation-studio-heading"
    >
      <div className="section-header">
        <div>
          <span className="section-eyebrow">Live Model 8 Inference</span>
          <h2 id="valuation-studio-heading">MOTORIQ Valuation Studio</h2>
        </div>
        <p className="section-desc">
          Contract loaded dynamically from <code className="mono">GET /api/v1/metadata</code>.
          Historical dataset variants (1983–2020), not a live dealership catalog.
        </p>
      </div>

      {metadataLoading && (
        <div className="state-banner is-loading" role="status" aria-live="polite">
          <RefreshCw size={18} className="spin" aria-hidden="true" />
          <div>
            <strong>Loading Model 8 contract from FastAPI backend...</strong>
            <p>
              If the backend is waking from a Render Free sleep state, initial response may take up
              to 25 seconds.
            </p>
          </div>
        </div>
      )}

      {metadataError && !metadataLoading && (
        <div className="state-banner is-error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <div className="banner-body">
            <strong>Live prediction backend unavailable</strong>
            <p>{metadataError}</p>
          </div>
          <button type="button" className="btn-secondary" onClick={onRetryMetadata}>
            <RefreshCw size={15} aria-hidden="true" />
            <span>Retry Connection</span>
          </button>
        </div>
      )}

      {metadata && (
        <div className="studio-layout">
          <form className="surface-card studio-form" onSubmit={handleSubmit} noValidate>
            <div className="example-bar">
              <span className="example-label">Verified Stage 1 Profiles:</span>
              <div className="example-chips">
                {EXAMPLE_PROFILES.map((prof) => (
                  <button
                    key={prof.id}
                    type="button"
                    className="chip-btn"
                    onClick={() => handleLoadExample(prof)}
                    title={prof.summary}
                  >
                    {prof.label}
                  </button>
                ))}
              </div>
              <button type="button" className="btn-ghost" onClick={handleReset}>
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset Form</span>
              </button>
            </div>

            <fieldset className="form-section">
              <legend>1. Vehicle Identity (Historical Dataset Variants)</legend>
              <div className="form-grid-3">
                <SearchableSelect
                  label="Brand"
                  value={form.brand}
                  options={metadata.supported_brands}
                  onChange={(val) => updateField("brand", val)}
                  placeholder="Search 32 brands..."
                  error={fieldErrors.brand}
                  helperText="Selecting a brand filters valid variants."
                />

                <SearchableSelect
                  label="Vehicle Model / Variant"
                  value={form.car_model}
                  options={availableModels}
                  onChange={(val) => updateField("car_model", val)}
                  placeholder={
                    form.brand
                      ? `Search ${availableModels.length} variants...`
                      : "Select brand first..."
                  }
                  disabled={!form.brand}
                  error={fieldErrors.car_model}
                  formatOptionLabel={formatModelLabel}
                  helperText={
                    form.brand
                      ? `${availableModels.length} historical ${form.brand} variants`
                      : "Select a brand to unlock variants."
                  }
                />

                <div className="field-group">
                  <label htmlFor="input-year" className="field-label">
                    Manufacturing Year
                  </label>
                  <input
                    id="input-year"
                    type="number"
                    step="1"
                    min={numDefs.year?.min}
                    max={numDefs.year?.max}
                    value={form.year}
                    onChange={(e) => updateField("year", e.target.value)}
                    placeholder={`${numDefs.year?.min}–${numDefs.year?.max}`}
                    aria-invalid={Boolean(fieldErrors.year)}
                    className={`text-input ${fieldErrors.year ? "has-error" : ""}`}
                  />
                  <span className="field-hint">
                    Range: {numDefs.year?.min}–{numDefs.year?.max} (integer)
                  </span>
                  {fieldErrors.year && (
                    <span className="field-error" role="alert">
                      {fieldErrors.year}
                    </span>
                  )}
                </div>
              </div>
            </fieldset>

            {rareCategoryNotices.length > 0 && (
              <div className="inline-warning" role="status">
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  {rareCategoryNotices.map((msg) => (
                    <p key={msg}>{msg}</p>
                  ))}
                </div>
              </div>
            )}

            <fieldset className="form-section">
              <legend>2. Mechanical Specifications</legend>
              <div className="form-grid-3">
                <div className="field-group">
                  <label htmlFor="input-engine" className="field-label">
                    Engine Capacity (CC)
                  </label>
                  <input
                    id="input-engine"
                    type="number"
                    step="1"
                    min={numDefs.engine?.min}
                    max={numDefs.engine?.max}
                    value={form.engine}
                    onChange={(e) => updateField("engine", e.target.value)}
                    placeholder={`${numDefs.engine?.min}–${numDefs.engine?.max}`}
                    aria-invalid={Boolean(fieldErrors.engine)}
                    className={`text-input ${fieldErrors.engine ? "has-error" : ""}`}
                  />
                  <span className="field-hint">
                    Range: {numDefs.engine?.min}–{numDefs.engine?.max} CC (integer)
                  </span>
                  {fieldErrors.engine && (
                    <span className="field-error" role="alert">
                      {fieldErrors.engine}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="input-max-power" className="field-label">
                    Maximum Power (bhp)
                  </label>
                  <input
                    id="input-max-power"
                    type="number"
                    step="any"
                    min={numDefs.max_power?.min}
                    max={numDefs.max_power?.max}
                    value={form.max_power}
                    onChange={(e) => updateField("max_power", e.target.value)}
                    placeholder={`${numDefs.max_power?.min}–${numDefs.max_power?.max}`}
                    aria-invalid={Boolean(fieldErrors.max_power)}
                    className={`text-input ${fieldErrors.max_power ? "has-error" : ""}`}
                  />
                  <span className="field-hint">
                    Range: {numDefs.max_power?.min}–{numDefs.max_power?.max} bhp
                  </span>
                  {fieldErrors.max_power && (
                    <span className="field-error" role="alert">
                      {fieldErrors.max_power}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="input-mileage" className="field-label">
                    Mileage (Model Numeric Feature)
                  </label>
                  <input
                    id="input-mileage"
                    type="number"
                    step="any"
                    min={numDefs.mileage?.min}
                    max={numDefs.mileage?.max}
                    value={form.mileage}
                    onChange={(e) => updateField("mileage", e.target.value)}
                    placeholder={`${numDefs.mileage?.min}–${numDefs.mileage?.max}`}
                    aria-invalid={Boolean(fieldErrors.mileage)}
                    className={`text-input ${fieldErrors.mileage ? "has-error" : ""}`}
                  />
                  <span className="field-hint">
                    Range: {numDefs.mileage?.min}–{numDefs.mileage?.max} (kmpl numeric feature)
                  </span>
                  {fieldErrors.mileage && (
                    <span className="field-error" role="alert">
                      {fieldErrors.mileage}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="input-seats" className="field-label">
                    Seat Count
                  </label>
                  <input
                    id="input-seats"
                    type="number"
                    step="1"
                    min={numDefs.seats?.min}
                    max={numDefs.seats?.max}
                    value={form.seats}
                    onChange={(e) => updateField("seats", e.target.value)}
                    placeholder={`${numDefs.seats?.min}–${numDefs.seats?.max}`}
                    aria-invalid={Boolean(fieldErrors.seats)}
                    className={`text-input ${fieldErrors.seats ? "has-error" : ""}`}
                  />
                  <span className="field-hint">
                    Range: {numDefs.seats?.min}–{numDefs.seats?.max} seats (integer)
                  </span>
                  {fieldErrors.seats && (
                    <span className="field-error" role="alert">
                      {fieldErrors.seats}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="input-fuel" className="field-label">
                    Fuel Type
                  </label>
                  <select
                    id="input-fuel"
                    value={form.fuel}
                    onChange={(e) => updateField("fuel", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.fuel)}
                    className={`select-input ${fieldErrors.fuel ? "has-error" : ""}`}
                  >
                    <option value="">Select fuel type...</option>
                    {metadata.supported_fuels.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.fuel && (
                    <span className="field-error" role="alert">
                      {fieldErrors.fuel}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="input-transmission" className="field-label">
                    Transmission
                  </label>
                  <select
                    id="input-transmission"
                    value={form.transmission}
                    onChange={(e) => updateField("transmission", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.transmission)}
                    className={`select-input ${fieldErrors.transmission ? "has-error" : ""}`}
                  >
                    <option value="">Select transmission...</option>
                    {metadata.supported_transmissions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.transmission && (
                    <span className="field-error" role="alert">
                      {fieldErrors.transmission}
                    </span>
                  )}
                </div>
              </div>

              {(form.fuel === "CNG" || form.fuel === "LPG") && (
                <div className="inline-info" role="note">
                  <Info size={16} aria-hidden="true" />
                  <p>
                    <strong>CNG/LPG Mileage Limitation:</strong> Original preprocessing stripped{" "}
                    <code className="mono">&apos; kmpl&apos;</code> only, coercing{" "}
                    <code className="mono">km/kg</code> strings to <code className="mono">NaN</code>{" "}
                    before median imputation (<code className="mono">19.16</code>). A{" "}
                    <code className="mono">km/kg</code> value is not unit-converted by the model.
                  </p>
                </div>
              )}
            </fieldset>

            <fieldset className="form-section">
              <legend>3. Usage &amp; Ownership</legend>
              <div className="form-grid-3">
                <div className="field-group">
                  <label htmlFor="input-km-driven" className="field-label">
                    Kilometers Driven
                  </label>
                  <input
                    id="input-km-driven"
                    type="number"
                    step="1"
                    min={numDefs.km_driven?.min}
                    max={numDefs.km_driven?.max}
                    value={form.km_driven}
                    onChange={(e) => updateField("km_driven", e.target.value)}
                    placeholder={`${numDefs.km_driven?.min}–${numDefs.km_driven?.max}`}
                    aria-invalid={Boolean(fieldErrors.km_driven)}
                    className={`text-input ${fieldErrors.km_driven ? "has-error" : ""}`}
                  />
                  <span className="field-hint">
                    Range: {numDefs.km_driven?.min}–{numDefs.km_driven?.max?.toLocaleString("en-IN")} km
                  </span>
                  {fieldErrors.km_driven && (
                    <span className="field-error" role="alert">
                      {fieldErrors.km_driven}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="input-seller-type" className="field-label">
                    Seller Type
                  </label>
                  <select
                    id="input-seller-type"
                    value={form.seller_type}
                    onChange={(e) => updateField("seller_type", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.seller_type)}
                    className={`select-input ${fieldErrors.seller_type ? "has-error" : ""}`}
                  >
                    <option value="">Select seller type...</option>
                    {metadata.supported_seller_types.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.seller_type && (
                    <span className="field-error" role="alert">
                      {fieldErrors.seller_type}
                    </span>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="input-owner" className="field-label">
                    Owner Category
                  </label>
                  <select
                    id="input-owner"
                    value={form.owner}
                    onChange={(e) => updateField("owner", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.owner)}
                    className={`select-input ${fieldErrors.owner ? "has-error" : ""}`}
                  >
                    <option value="">Select owner category...</option>
                    {metadata.supported_owners.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.owner && (
                    <span className="field-error" role="alert">
                      {fieldErrors.owner}
                    </span>
                  )}
                </div>
              </div>

              <div className="derived-readout">
                <span>
                  Backend-derived <code className="mono">km_per_year</code> (fixed reference{" "}
                  <code className="mono">{metadata.fixed_reference_year}</code>):
                </span>
                <strong className="mono">
                  {derivedKmPerYear !== null
                    ? `${derivedKmPerYear.toLocaleString("en-IN")} km/yr`
                    : "Enter valid year & km_driven"}
                </strong>
              </div>
            </fieldset>

            <div className="submit-row">
              <button type="submit" className="btn-primary submit-btn" disabled={submitting}>
                <Gauge size={18} aria-hidden="true" />
                <span>{submitting ? "Running Model 8 Inference..." : "Estimate Vehicle Price"}</span>
              </button>
              <span className="muted submit-note">
                Dataset ranges reflect 1983–2020 training records and do not guarantee validity for
                every combination.
              </span>
            </div>
          </form>

          <aside className="studio-results-col" aria-live="polite">
            <article className="surface-card result-card">
              <div className="card-header-row">
                <Gauge size={18} className="accent-icon" aria-hidden="true" />
                <h3>Model 8 Price Estimate</h3>
              </div>

              {submitting && (
                <div className="result-placeholder">
                  <RefreshCw size={22} className="spin" aria-hidden="true" />
                  <p>Executing stateless OLS LinearRegression via FastAPI...</p>
                </div>
              )}

              {submitError && !submitting && (
                <div className="result-error-box" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>Inference Request Error</strong>
                    <p>{submitError}</p>
                  </div>
                </div>
              )}

              {!submitting && !submitError && !predictionResult && (
                <div className="result-placeholder">
                  <p>
                    Complete all 12 vehicle fields or load a verified Stage 1 profile, then click{" "}
                    <strong>Estimate Vehicle Price</strong>.
                  </p>
                </div>
              )}

              {predictionResult && !submitting && (
                <div className="result-output">
                  {predictionResult.predicted_price_inr <= 0 ? (
                    <div className="negative-alert" role="alert">
                      <AlertTriangle size={18} aria-hidden="true" />
                      <div>
                        <strong>Non-Positive Model Output (Unusable Valuation)</strong>
                        <p>
                          Unconstrained OLS LinearRegression produced a non-positive raw estimate.
                          This is preserved without clamping and is not a usable vehicle valuation.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="price-display">
                    <span className="price-label">Raw Predicted Selling Price (INR)</span>
                    <strong
                      className={`price-inr mono ${
                        predictionResult.predicted_price_inr <= 0 ? "is-negative" : ""
                      }`}
                    >
                      {formatInr(predictionResult.predicted_price_inr)}
                    </strong>
                    <span className="price-lakh mono">
                      {formatLakh(predictionResult.predicted_price_inr)}
                    </span>
                    <span className="price-exact mono muted">
                      Exact raw output: {predictionResult.predicted_price_inr}
                    </span>
                  </div>

                  {predictionResult.warnings?.length > 0 && (
                    <div className="warnings-box" role="status">
                      <strong>Model Limitation Warnings</strong>
                      <ul>
                        {predictionResult.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <dl className="result-meta-list">
                    <div>
                      <dt>Model Version</dt>
                      <dd className="mono">{predictionResult.model_version}</dd>
                    </div>
                    <div>
                      <dt>Schema Version</dt>
                      <dd className="mono">{predictionResult.schema_version}</dd>
                    </div>
                    <div>
                      <dt>Historical Model 8 R² / RMSE</dt>
                      <dd className="mono">
                        {metadata.historical_metrics?.r2} / ₹2,07,320
                      </dd>
                    </div>
                  </dl>

                  <p className="muted disclaimer-small">
                    Educational regression estimate based on historical CarDekho data (1983–2020),
                    not a certified appraisal or guaranteed market price.
                  </p>
                </div>
              )}
            </article>

            <article className="surface-card inspector-card">
              <button
                type="button"
                className="inspector-toggle"
                aria-expanded={inspectorOpen}
                onClick={() => setInspectorOpen((prev) => !prev)}
              >
                <span className="inspector-title">
                  <Terminal size={16} className="accent-icon" aria-hidden="true" />
                  <span>API Request &amp; Response Inspector</span>
                </span>
                {inspectorOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {inspectorOpen && (
                <div className="inspector-body">
                  <div className="inspector-row">
                    <span className="muted">Endpoint</span>
                    <code className="mono">{API_BASE_URL}/api/v1/predict</code>
                  </div>
                  <div className="inspector-row">
                    <span className="muted">Latest Status</span>
                    <code className="mono">
                      {lastHttpStatus !== null ? `HTTP ${lastHttpStatus}` : "No request sent yet"}
                    </code>
                  </div>

                  <div className="inspector-block">
                    <div className="inspector-block-head">
                      <span>Request Payload JSON</span>
                      <button
                        type="button"
                        className="copy-btn"
                        onClick={handleCopyRequest}
                      >
                        {copiedReq ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedReq ? "Copied" : "Copy JSON"}</span>
                      </button>
                    </div>
                    <pre className="code-box mono">
                      {JSON.stringify(
                        lastRequestPayload || buildPredictPayload(form),
                        null,
                        2
                      )}
                    </pre>
                  </div>

                  <div className="inspector-block">
                    <div className="inspector-block-head">
                      <span>Live Server Response JSON</span>
                    </div>
                    <pre className="code-box mono">
                      {predictionResult
                        ? JSON.stringify(predictionResult, null, 2)
                        : submitError
                          ? JSON.stringify({ error: submitError, status: lastHttpStatus }, null, 2)
                          : "// Submit a prediction to inspect the live FastAPI response"}
                    </pre>
                  </div>
                </div>
              )}
            </article>
          </aside>
        </div>
      )}
    </section>
  );
}
