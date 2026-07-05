const express = require("express");

const {
  appendLearningLog,
  completeStudentLesson,
  getLessonByLevel,
  getStudentLessonProgress
} = require("../database");
const { requirePermission } = require("./auth-middleware");

const router = express.Router();

router.get("/student/lessons/progress", requirePermission("lessons.progress.own"), async (req, res, next) => {
  try {
    const progress = await getStudentLessonProgress(req.user.id);

    res.json({
      success: true,
      message: "Lesson progress loaded.",
      data: {
        progress
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/student/lessons/:levelId/complete", requirePermission("lessons.complete.own"), async (req, res, next) => {
  try {
    const levelId = Number(req.params.levelId);

    if (!Number.isInteger(levelId) || levelId < 1 || levelId > 24) {
      res.status(400).json({
        success: false,
        message: "Invalid lesson id.",
        data: null
      });
      return;
    }

    const progress = await completeStudentLesson(req.user.id, levelId);
    await appendLearningLog({
      user_id: req.user.id,
      lesson_id: levelId,
      action_type: "lesson_complete",
      details: {
        next_unlocked_lesson_id:
          progress.unlockedLevel > levelId ? progress.unlockedLevel : null
      }
    });

    res.json({
      success: true,
      message: "Lesson completed.",
      data: {
        progress
      }
    });
  } catch (error) {
    if (error.message.includes("locked")) {
      res.status(403).json({
        success: false,
        message: error.message,
        data: null
      });
      return;
    }

    if (error.message.includes("not found")) {
      res.status(404).json({
        success: false,
        message: error.message,
        data: null
      });
      return;
    }

    next(error);
  }
});

router.get("/lessons/:levelId", async (req, res, next) => {
  try {
    const levelId = Number(req.params.levelId);

    if (!Number.isInteger(levelId) || levelId < 1) {
      res.status(400).json({
        success: false,
        message: "Invalid lesson id.",
        data: null
      });
      return;
    }

    const lesson = await getLessonByLevel(levelId);

    if (!lesson) {
      res.status(404).json({
        success: false,
        message: "Lesson not found.",
        data: null
      });
      return;
    }

    res.json({
      success: true,
      message: "Lesson loaded.",
      data: {
        lesson
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
