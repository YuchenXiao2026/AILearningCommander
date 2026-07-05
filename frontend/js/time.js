export function parseUtcTimestamp(value) {
  if (!value) return null;

  const text = String(value).trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const normalized = hasTimezone ? text : `${text.replace(" ", "T")}Z`;
  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatLocalDateTime(value) {
  const date = parseUtcTimestamp(value);
  if (!date) return value || "";

  return date.toLocaleString([], {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function formatLocalDateTimeInput(value) {
  const date = parseUtcTimestamp(value);
  if (!date) return value || "";

  const parts = new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${byType.year}-${byType.month}-${byType.day}T${byType.hour}:${byType.minute}`;
}

export function localDateTimeInputToUtcTimestamp(value) {
  if (!value) return "";

  const date = new Date(String(value).trim());
  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 19).replace("T", " ");
}

export function formatLocalTime(value) {
  const date = parseUtcTimestamp(value);
  if (!date) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}
