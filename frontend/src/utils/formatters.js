export function formatInr(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const absStr = String(Math.abs(rounded));
  if (absStr.length <= 3) {
    return `${sign}₹${absStr}`;
  }
  const last3 = absStr.slice(-3);
  let rest = absStr.slice(0, -3);
  const groups = [];
  while (rest.length > 2) {
    groups.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) {
    groups.unshift(rest);
  }
  return `${sign}₹${groups.join(",")},${last3}`;
}

export function formatLakh(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }
  const lakh = value / 100000;
  return `Approx. ${lakh.toFixed(2)} Lakh`;
}

export function formatModelLabel(rawModel) {
  if (!rawModel) return "";
  return String(rawModel).replaceAll("_", " ");
}
