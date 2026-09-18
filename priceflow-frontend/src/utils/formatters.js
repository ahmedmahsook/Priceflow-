/**
 * Safe conversion utility for ISO strings, Date objects, or Protobuf timestamp objects ({ seconds, nanos })
 */
export function toDate(value) {
  if (value === null || value === undefined) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "object" && value !== null && ("seconds" in value || value.seconds !== undefined)) {
    const seconds = Number(value.seconds);
    const nanos = Number(value.nanos || 0);
    if (Number.isNaN(seconds) || Number.isNaN(nanos)) return null;

    const ms = seconds * 1000 + Math.floor(nanos / 1000000);
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "number") {
    if (Number.isNaN(value)) return null;
    const ms = value < 1e11 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isNaN(num)) return null;
      const ms = num < 1e11 ? num * 1000 : num;
      const date = new Date(ms);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

/**
 * Safe locale date/time formatting helper
 */
export function formatDate(value) {
  const d = toDate(value);
  return d ? d.toLocaleString() : "—";
}

/**
 * Format price in Indian Rupees (₹) with Indian locale grouping (e.g. ₹1,25,000)
 */
export function formatCurrency(amount, options = {}) {
  const num = Number(amount || 0);
  const showDecimals = options.showDecimals ?? (num % 1 !== 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

/**
 * Shorten long IDs cleanly
 */
export function shortId(value, length = 8) {
  if (!value) return "—";
  const str = String(value);
  return str.length > length ? `${str.slice(0, length)}…` : str;
}
