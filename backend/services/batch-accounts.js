const xlsx = require("xlsx");

const BATCH_PREVIEW_EXPIRES_MS = 5 * 60 * 1000;

const ADMIN_BATCH_HEADERS = [
  "username",
  "password",
  "school_name",
  "province",
  "real_name",
  "role",
  "invitation_code"
];

const TEACHER_BATCH_HEADERS = [
  "username",
  "password",
  "real_name",
  "school_name",
  "province",
  "invitation_code"
];

function normalizeCell(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function readBatchWorkbook(fileBase64) {
  const workbook = xlsx.read(Buffer.from(fileBase64, "base64"), {
    type: "buffer",
    cellDates: false
  });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    return [];
  }

  return xlsx.utils.sheet_to_json(workbook.Sheets[firstSheetName], {
    defval: "",
    raw: false
  });
}

function createWorkbookBuffer(headers, exampleRows, sheetName) {
  const worksheet = xlsx.utils.aoa_to_sheet([headers, ...exampleRows]);
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(workbook, worksheet, sheetName);

  return xlsx.write(workbook, {
    type: "buffer",
    bookType: "xlsx"
  });
}

function batchSummary(rows) {
  return {
    total_count: rows.length,
    valid_count: rows.filter((row) => row.is_valid).length,
    error_count: rows.filter((row) => !row.is_valid).length
  };
}

function isPreviewExpired(previewCheckedAt) {
  const checkedAt = new Date(previewCheckedAt);

  return (
    Number.isNaN(checkedAt.getTime()) ||
    Date.now() - checkedAt.getTime() > BATCH_PREVIEW_EXPIRES_MS
  );
}

function baseBatchResponse(rows) {
  return {
    rows,
    summary: batchSummary(rows),
    preview_checked_at: new Date().toISOString(),
    preview_expires_in_seconds: BATCH_PREVIEW_EXPIRES_MS / 1000
  };
}

module.exports = {
  ADMIN_BATCH_HEADERS,
  BATCH_PREVIEW_EXPIRES_MS,
  TEACHER_BATCH_HEADERS,
  baseBatchResponse,
  batchSummary,
  createWorkbookBuffer,
  isPreviewExpired,
  normalizeCell,
  readBatchWorkbook
};
