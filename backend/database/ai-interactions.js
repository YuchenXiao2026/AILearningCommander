const { run } = require("./connection");

function normalizeNullableId(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeNullableNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function normalizeText(value, maxLength = 20000) {
  return typeof value === "string" ? value.slice(0, maxLength) : "";
}

async function appendAiInteraction({
  user_id,
  class_id = null,
  lesson_id = null,
  request_log_id = null,
  response_log_id = null,
  provider = "",
  model = "",
  request_text = "",
  response_text = "",
  request_tokens = null,
  response_tokens = null
}) {
  const result = await run(
    `
      INSERT INTO logs_AI_interaction (
        user_id,
        class_id,
        lesson_id,
        request_log_id,
        response_log_id,
        provider,
        model,
        request_text,
        response_text,
        request_tokens,
        response_tokens
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      normalizeNullableId(user_id),
      normalizeNullableId(class_id),
      normalizeNullableId(lesson_id),
      normalizeNullableId(request_log_id),
      normalizeNullableId(response_log_id),
      normalizeText(provider, 80),
      normalizeText(model, 120),
      normalizeText(request_text),
      normalizeText(response_text),
      normalizeNullableNumber(request_tokens),
      normalizeNullableNumber(response_tokens)
    ]
  );

  return result.id;
}

module.exports = {
  appendAiInteraction
};
