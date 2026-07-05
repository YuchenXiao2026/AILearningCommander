const { get, run } = require("./connection");

const MAX_CODE_CHARS = 500000;
const VALID_EDITOR_MODES = new Set(["single_file", "split_web"]);

function normalizeCode(value) {
  return typeof value === "string" ? value.slice(0, MAX_CODE_CHARS) : "";
}

function normalizeDraft(row) {
  if (!row) return null;

  return {
    code_last_draft_id: row.code_last_draft_id,
    user_id: row.user_id,
    lesson_id: row.lesson_id,
    level_id: row.lesson_order,
    editor_mode: row.editor_mode,
    integrated_code: row.integrated_code || "",
    html_code: row.html_code || "",
    css_code: row.css_code || "",
    js_code: row.js_code || "",
    saved_at: row.saved_at,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

async function getLessonIdByLevel(levelId) {
  return get(
    `
      SELECT lesson_id, lesson_order
      FROM lessons
      WHERE lesson_order = ? AND is_active = 1
    `,
    [levelId]
  );
}

async function getCodeLastDraft(userId, levelId) {
  const lesson = await getLessonIdByLevel(levelId);

  if (!lesson) {
    return {
      lesson: null,
      draft: null
    };
  }

  const row = await get(
    `
      SELECT
        cld.*,
        l.lesson_order
      FROM code_last_drafts cld
      JOIN lessons l ON l.lesson_id = cld.lesson_id
      WHERE cld.user_id = ? AND cld.lesson_id = ?
    `,
    [userId, lesson.lesson_id]
  );

  return {
    lesson,
    draft: normalizeDraft(row)
  };
}

async function saveCodeLastDraft(userId, levelId, payload) {
  const lesson = await getLessonIdByLevel(levelId);

  if (!lesson) {
    return {
      lesson: null,
      draft: null
    };
  }

  const editorMode = payload.editor_mode;
  if (!VALID_EDITOR_MODES.has(editorMode)) {
    throw new Error("Invalid editor mode.");
  }

  const integratedCode = normalizeCode(payload.integrated_code);
  const htmlCode = normalizeCode(payload.html_code);
  const cssCode = normalizeCode(payload.css_code);
  const jsCode = normalizeCode(payload.js_code);

  await run(
    `
      INSERT INTO code_last_drafts (
        user_id,
        lesson_id,
        editor_mode,
        integrated_code,
        html_code,
        css_code,
        js_code,
        saved_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id, lesson_id) DO UPDATE SET
        editor_mode = excluded.editor_mode,
        integrated_code = excluded.integrated_code,
        html_code = excluded.html_code,
        css_code = excluded.css_code,
        js_code = excluded.js_code,
        saved_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    `,
    [
      userId,
      lesson.lesson_id,
      editorMode,
      integratedCode,
      htmlCode,
      cssCode,
      jsCode
    ]
  );

  return getCodeLastDraft(userId, levelId);
}

module.exports = {
  getCodeLastDraft,
  saveCodeLastDraft
};
