function parseUtcTimestamp(value) {
  if (!value) return null;

  const text = String(value).trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const normalized = hasTimezone ? text : `${text.replace(" ", "T")}Z`;
  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

function toSqliteUtcTimestamp(date) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function localInputToUtcTimestamp(value) {
  if (!value) return null;

  const text = String(value).trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const isSqliteUtcTimestamp = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?$/.test(text);
  const normalized = isSqliteUtcTimestamp && !hasTimezone
    ? `${text.replace(" ", "T")}Z`
    : text;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return null;

  return toSqliteUtcTimestamp(date);
}

module.exports = {
  localInputToUtcTimestamp,
  parseUtcTimestamp,
  toSqliteUtcTimestamp
};
