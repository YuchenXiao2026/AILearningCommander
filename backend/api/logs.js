const express = require("express");

const {
  appendCodeLog,
  FRONTEND_LOG_ACTIONS,
  appendLearningLog
} = require("../database");
const { requireLogin } = require("./auth-middleware");

const router = express.Router();

router.post("/logs", requireLogin, async (req, res, next) => {
  const actionType =
    typeof req.body?.action_type === "string" ? req.body.action_type.trim() : "";

  if (!FRONTEND_LOG_ACTIONS.has(actionType)) {
    res.status(400).json({
      success: false,
      message: "Unsupported frontend log action type.",
      data: null
    });
    return;
  }

  try {
    const learningLogId = await appendLearningLog({
      user_id: req.user.id,
      class_id: req.body?.class_id,
      lesson_id: req.body?.lesson_id,
      action_type: actionType,
      details: req.body?.details
    });

    let codeLogId = null;
    if (actionType === "code_run") {
      const codeLog = await appendCodeLog({
        user_id: req.user.id,
        lesson_id: req.body?.lesson_id,
        source_event: "code_run",
        editor_mode: req.body?.details?.editor_mode,
        integrated_code: req.body?.details?.integrated_code,
        html_code: req.body?.details?.html_code,
        css_code: req.body?.details?.css_code,
        js_code: req.body?.details?.js_code,
        linked_learning_log_id: learningLogId
      });
      codeLogId = codeLog.code_log_id;
    }

    res.status(201).json({
      success: true,
      message: "Log recorded.",
      data: {
        learning_log_id: learningLogId,
        code_log_id: codeLogId
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
