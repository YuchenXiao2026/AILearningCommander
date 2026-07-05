const express = require("express");
const {
  appendLearningLog,
  getCodeLastDraft,
  saveCodeLastDraft
} = require("../database");
const { requirePermission } = require("./auth-middleware");

const router = express.Router();

function parseLevelId(value) {
  const levelId = Number(value);
  return Number.isInteger(levelId) && levelId >= 1 && levelId <= 24 ? levelId : null;
}

router.get("/lessons/:levelId/code-last-draft", requirePermission("drafts.save"), async (req, res, next) => {
  try {
    const levelId = parseLevelId(req.params.levelId);

    if (!levelId) {
      res.status(400).json({
        success: false,
        message: "Invalid lesson id.",
        data: null
      });
      return;
    }

    const result = await getCodeLastDraft(req.user.id, levelId);

    if (!result.lesson) {
      res.status(404).json({
        success: false,
        message: "Lesson not found.",
        data: null
      });
      return;
    }

    res.json({
      success: true,
      message: "Code draft loaded.",
      data: {
        draft: result.draft
      }
    });
  } catch (error) {
    next(error);
  }
});

router.put("/lessons/:levelId/code-last-draft", requirePermission("drafts.save"), async (req, res, next) => {
  try {
    const levelId = parseLevelId(req.params.levelId);

    if (!levelId) {
      res.status(400).json({
        success: false,
        message: "Invalid lesson id.",
        data: null
      });
      return;
    }

    const result = await saveCodeLastDraft(req.user.id, levelId, req.body || {});

    if (!result.lesson) {
      res.status(404).json({
        success: false,
        message: "Lesson not found.",
        data: null
      });
      return;
    }

    await appendLearningLog({
      user_id: req.user.id,
      lesson_id: levelId,
      action_type: "code_save",
      details: {
        editor_mode: result.draft?.editor_mode || req.body?.editor_mode || null
      }
    });

    res.json({
      success: true,
      message: "Code draft saved.",
      data: {
        draft: result.draft
      }
    });
  } catch (error) {
    if (error.message === "Invalid editor mode.") {
      res.status(400).json({
        success: false,
        message: error.message,
        data: null
      });
      return;
    }

    next(error);
  }
});

module.exports = router;
