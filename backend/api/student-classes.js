const express = require("express");
const {
  appendLearningLog,
  getStudentClasses,
  joinClassByCode,
  leaveStudentClass
} = require("../database");
const { requirePermission } = require("./auth-middleware");

const router = express.Router();

router.get("/student/classes", requirePermission("classes.join"), async (req, res) => {
  try {
    const classes = await getStudentClasses(req.user.id);

    res.json({
      success: true,
      message: "ok",
      data: {
        classes
      }
    });
  } catch (error) {
    res.status(403).json({
      success: false,
      message: error.message,
      data: null
    });
  }
});

router.post("/student/classes/join", requirePermission("classes.join"), async (req, res) => {
  const classCode =
    typeof req.body?.class_code === "string"
      ? req.body.class_code.trim().toUpperCase()
      : "";

  if (!/^[A-Z0-9]{6}$/.test(classCode)) {
    res.status(400).json({
      success: false,
      message: "Class code must be 6 letters or numbers.",
      data: null
    });
    return;
  }

  try {
    const classRow = await joinClassByCode(req.user.id, classCode);
    await appendLearningLog({
      user_id: req.user.id,
      class_id: classRow.class_id,
      action_type: "class_join",
      details: {
        class_code: classCode
      }
    });

    res.status(201).json({
      success: true,
      message: "Class joined.",
      data: {
        class: classRow
      }
    });
  } catch (error) {
    const statusCode = error.message.includes("active students") ? 403 : 404;

    res.status(statusCode).json({
      success: false,
      message: error.message,
      data: null
    });
  }
});

router.patch("/student/classes/:classId/leave", requirePermission("classes.join"), async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const didLeave = await leaveStudentClass(req.user.id, classId);

    if (!didLeave) {
      res.status(404).json({
        success: false,
        message: "Class enrollment was not found.",
        data: null
      });
      return;
    }

    await appendLearningLog({
      user_id: req.user.id,
      class_id: classId,
      action_type: "class_leave",
      details: {}
    });

    res.json({
      success: true,
      message: "Class left.",
      data: null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to leave class.",
      data: null
    });
  }
});

module.exports = router;
