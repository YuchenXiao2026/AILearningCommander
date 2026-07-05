const { run } = require("./connection");

const ALL_OPERATION_TYPES = new Set([
  "user_register",
  "user_login",
  "user_logout",
  "password_change",
  "admin_user_create",
  "admin_user_update",
  "admin_user_active_change",
  "admin_invitation_create",
  "admin_invitation_update",
  "admin_class_create",
  "admin_class_update",
  "admin_class_active_change",
  "admin_class_member_assign",
  "admin_student_move",
  "teacher_class_create",
  "teacher_class_archive",
  "teacher_class_restore",
  "teacher_class_delete",
  "teacher_batch_students_create"
]);

function normalizeNullableId(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeOperationType(operationType) {
  if (typeof operationType !== "string" || !operationType.trim()) {
    throw new Error("Operation type is required.");
  }

  const normalizedOperationType = operationType.trim();
  if (!ALL_OPERATION_TYPES.has(normalizedOperationType)) {
    throw new Error("Unsupported operation log type.");
  }

  return normalizedOperationType;
}

function normalizeDetails(details) {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return {};
  }

  return details;
}

async function appendOperationLog({
  actor_user_id = null,
  target_user_id = null,
  target_class_id = null,
  operation_type,
  details = {}
}) {
  await run(
    `
      INSERT INTO logs_operation (
        actor_user_id,
        target_user_id,
        target_class_id,
        operation_type,
        details_json
      )
      VALUES (?, ?, ?, ?, ?)
    `,
    [
      normalizeNullableId(actor_user_id),
      normalizeNullableId(target_user_id),
      normalizeNullableId(target_class_id),
      normalizeOperationType(operation_type),
      JSON.stringify(normalizeDetails(details))
    ]
  );
}

module.exports = {
  ALL_OPERATION_TYPES,
  appendOperationLog
};
