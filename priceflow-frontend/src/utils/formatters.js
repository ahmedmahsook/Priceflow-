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
 * Format price in Indian Rupees (₹) with Indian locale grouping (e.g. ₹1,000.00, ₹2,500.00, ₹29.40)
 */
export function formatCurrency(amount, options = {}) {
  if (amount === undefined || amount === null || amount === "") return "₹0.00";
  const num = Number(amount);
  if (Number.isNaN(num)) return "₹0.00";
  const showDecimals = options.showDecimals ?? true;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

/**
 * Format user display identity prioritizing username, name, or clean fallback
 * DO NOT fabricate fake names or usernames if API does not supply them.
 */
export function formatUserDisplay(userObj, fallbackLabel = "User") {
  if (!userObj) return fallbackLabel;
  if (typeof userObj === "string") {
    // If it's a string, check if it's an email or username
    if (userObj.includes("@")) return userObj.startsWith("@") ? userObj : userObj.split("@")[0];
    return userObj;
  }
  if (userObj.username) {
    return userObj.username.startsWith("@") ? userObj.username : `@${userObj.username}`;
  }
  if (userObj.name || userObj.full_name) {
    return userObj.name || userObj.full_name;
  }
  if (userObj.email) {
    return userObj.email;
  }
  return fallbackLabel;
}

/**
 * Shorten long IDs cleanly when needed for secondary technical display
 */
export function shortId(value, length = 8) {
  if (!value) return "—";
  const str = String(value);
  return str.length > length ? `${str.slice(0, length)}…` : str;
}

/**
 * Format timestamp into friendly relative time (e.g. "Just now", "2 minutes ago", "Yesterday", "Sep 27")
 */
export function formatTimeAgo(value) {
  const date = toDate(value);
  if (!date) return "—";

  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 0) return "Just now";
  if (diffInSeconds < 60) return "Just now";

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes === 1) return "1 minute ago";
  if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`;

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours === 1) return "1 hour ago";
  if (diffInHours < 24) return `${diffInHours} hours ago`;

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return "Yesterday";
  if (diffInDays < 7) return `${diffInDays} days ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * Helper to determine destination route for a notification
 */
export function getNotificationLink(notification) {
  if (!notification) return "/";
  const refType = (notification.reference_type || "").toUpperCase();
  const notifType = (notification.type || "").toUpperCase();
  const refId = notification.reference_id;

  if (refType === "AUCTION" || notifType === "OUTBID" || notifType === "AUCTION_WON") {
    return refId ? `/auctions/${refId}` : "/auctions";
  }

  if (refType === "ORDER" || notifType === "ORDER_STATUS" || notifType === "REFUND") {
    return refId ? `/orders/${refId}` : "/orders";
  }

  if (refType === "DISPUTE" || notifType === "DISPUTE_RESOLVED") {
    return refId ? `/orders/${refId}` : "/orders";
  }

  return "/notifications";
}


