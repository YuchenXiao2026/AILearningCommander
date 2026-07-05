const { run } = require("./connection");

const FRONTEND_LOG_ACTIONS = new Set([
  "lesson_open",
  "code_run",
  "execution_error",
  "ui_tab_change",
  "ui_button_click"
]);

const ALL_LOG_ACTIONS = new Set([
  "lesson_open",
  "class_join",
  "class_leave",
  "lesson_complete",
  "code_save",
  "code_run",
  "submission",
  "execution_error",
  "ai_message_sent",
  "ai_message_received",
  "ui_tab_change",
  "ui_button_click",
  "client_error",
  "api_error"
]);

function normalizeNullableId(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeActionType(actionType) {
  if (typeof actionType !== "string" || !actionType.trim()) {
    throw new Error("Action type is required.");
  }

  const normalizedActionType = actionType.trim();
  if (!ALL_LOG_ACTIONS.has(normalizedActionType)) {
    throw new Error("Unsupported log action type.");
  }

  return normalizedActionType;
}

function normalizeDetails(details) {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return {};
  }

  return details;
}

async function appendLearningLog({
  user_id,
  class_id = null,
  lesson_id = null,
  action_type,
  details = {}
}) {
  const normalizedUserId = normalizeNullableId(user_id);
  if (!normalizedUserId) {
    throw new Error("A valid user id is required.");
  }

  const result = await run(
    `
      INSERT INTO logs_learning (
        user_id,
        class_id,
        lesson_id,
        action_type,
        details_json
      )
      VALUES (?, ?, ?, ?, ?)
    `,
    [
      normalizedUserId,
      normalizeNullableId(class_id),
      normalizeNullableId(lesson_id),
      normalizeActionType(action_type),
      JSON.stringify(normalizeDetails(details))
    ]
  );

  return result.id;
}

module.exports = {
  ALL_LOG_ACTIONS,
  FRONTEND_LOG_ACTIONS,
  appendLearningLog
};
