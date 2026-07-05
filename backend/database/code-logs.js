const crypto = require("crypto");

const { run } = require("./connection");

const MAX_CODE_CHARS = 500000;

function normalizeNullableId(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeEditorMode(editorMode) {
  return editorMode === "split_web" ? "split_web" : "single_file";
}

function normalizeCode(value) {
  return typeof value === "string" ? value.slice(0, MAX_CODE_CHARS) : "";
}

function buildCodeHash(parts) {
  return crypto.createHash("sha256").update(parts.join("\n@@@\n")).digest("hex");
}

async function appendCodeLog({
  user_id,
  lesson_id,
  source_event,
  editor_mode,
  integrated_code = "",
  html_code = "",
  css_code = "",
  js_code = "",
  linked_learning_log_id = null
}) {
  const normalizedEditorMode = normalizeEditorMode(editor_mode);
  const normalizedIntegratedCode = normalizeCode(integrated_code);
  const normalizedHtmlCode = normalizeCode(html_code);
  const normalizedCssCode = normalizeCode(css_code);
  const normalizedJsCode = normalizeCode(js_code);
  const codeHash = buildCodeHash([
    normalizedEditorMode,
    normalizedIntegratedCode,
    normalizedHtmlCode,
    normalizedCssCode,
    normalizedJsCode
  ]);

  const result = await run(
    `
      INSERT INTO logs_code (
        user_id,
        lesson_id,
        source_event,
        editor_mode,
        integrated_code,
        html_code,
        css_code,
        js_code,
        code_hash,
        linked_learning_log_id
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      normalizeNullableId(user_id),
      normalizeNullableId(lesson_id),
      String(source_event || "code_run").slice(0, 80),
      normalizedEditorMode,
      normalizedIntegratedCode,
      normalizedHtmlCode,
      normalizedCssCode,
      normalizedJsCode,
      codeHash,
      normalizeNullableId(linked_learning_log_id)
    ]
  );

  return {
    code_log_id: result.id,
    code_hash: codeHash
  };
}

module.exports = {
  appendCodeLog
};
