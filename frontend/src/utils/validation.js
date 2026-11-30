const INTEGER_FIELDS = new Set(["year", "km_driven", "engine", "seats"]);
const FLOAT_FIELDS = new Set(["max_power", "mileage"]);

export function createEmptyForm() {
  return {
    brand: "",
    car_model: "",
    year: "",
    km_driven: "",
    engine: "",
    max_power: "",
    mileage: "",
    seats: "",
    fuel: "",
    transmission: "",
    seller_type: "",
    owner: "",
  };
}

export function formFromPayload(payload) {
  return {
    brand: String(payload.brand ?? ""),
    car_model: String(payload.car_model ?? ""),
    year: String(payload.year ?? ""),
    km_driven: String(payload.km_driven ?? ""),
    engine: String(payload.engine ?? ""),
    max_power: String(payload.max_power ?? ""),
    mileage: String(payload.mileage ?? ""),
    seats: String(payload.seats ?? ""),
    fuel: String(payload.fuel ?? ""),
    transmission: String(payload.transmission ?? ""),
    seller_type: String(payload.seller_type ?? ""),
    owner: String(payload.owner ?? ""),
  };
}

export function validateForm(form, metadata) {
  const errors = {};
  if (!metadata) {
    return { valid: false, errors: { _form: "Model metadata is unavailable." } };
  }

  if (!form.brand) {
    errors.brand = "Select a vehicle brand.";
  } else if (!metadata.supported_brands.includes(form.brand)) {
    errors.brand = "Selected brand is not supported by Model 8.";
  }

  const validModels = form.brand ? metadata.brand_to_models[form.brand] || [] : [];
  if (!form.car_model) {
    errors.car_model = "Select a vehicle model/variant.";
  } else if (form.brand && !validModels.includes(form.car_model)) {
    errors.car_model = "Selected vehicle model is not valid for this brand.";
  }

  const categoricalChecks = [
    ["fuel", metadata.supported_fuels, "Select a fuel type."],
    ["transmission", metadata.supported_transmissions, "Select a transmission type."],
    ["seller_type", metadata.supported_seller_types, "Select a seller type."],
    ["owner", metadata.supported_owners, "Select an owner category."],
  ];

  for (const [field, allowed, msg] of categoricalChecks) {
    if (!form[field]) {
      errors[field] = msg;
    } else if (!allowed.includes(form[field])) {
      errors[field] = `Unsupported ${field.replace("_", " ")} value.`;
    }
  }

  const numericDefs = metadata.numeric_features || {};
  for (const field of [...INTEGER_FIELDS, ...FLOAT_FIELDS]) {
    const raw = String(form[field] ?? "").trim();
    if (!raw) {
      errors[field] = "This field is required.";
      continue;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      errors[field] = "Enter a valid finite number.";
      continue;
    }
    if (INTEGER_FIELDS.has(field) && !Number.isInteger(num)) {
      errors[field] = "Enter a whole integer value.";
      continue;
    }
    const bounds = numericDefs[field];
    if (bounds && (num < bounds.min || num > bounds.max)) {
      errors[field] = `Must be between ${bounds.min} and ${bounds.max} (${bounds.unit}).`;
      continue;
    }
    if (field === "year" && metadata.fixed_reference_year - num + 1 <= 0) {
      errors[field] = "Manufacturing year causes an invalid km_per_year denominator.";
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function buildPredictPayload(form) {
  return {
    brand: form.brand,
    car_model: form.car_model,
    year: Number.parseInt(String(form.year).trim(), 10),
    km_driven: Number.parseInt(String(form.km_driven).trim(), 10),
    engine: Number.parseInt(String(form.engine).trim(), 10),
    max_power: Number.parseFloat(String(form.max_power).trim()),
    mileage: Number.parseFloat(String(form.mileage).trim()),
    seats: Number.parseInt(String(form.seats).trim(), 10),
    fuel: form.fuel,
    transmission: form.transmission,
    seller_type: form.seller_type,
    owner: form.owner,
  };
}

export function validatePredictResponse(data) {
  if (!data || typeof data !== "object") {
    return false;
  }
  if (data.status !== "ok") return false;
  if (typeof data.predicted_price_inr !== "number" || !Number.isFinite(data.predicted_price_inr)) {
    return false;
  }
  if (typeof data.model_version !== "string" || typeof data.schema_version !== "string") {
    return false;
  }
  if (!Array.isArray(data.warnings)) {
    return false;
  }
  return true;
}
