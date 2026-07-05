const express = require("express");

const aiRoutes = require("./ai");
const adminRoutes = require("./admin");
const authRoutes = require("./auth");
const codeLastDraftRoutes = require("./code-last-draft");
const lessonRoutes = require("./lessons");
const logRoutes = require("./logs");
const studentClassRoutes = require("./student-classes");
const teacherClassRoutes = require("./teacher-classes");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "ok",
    data: {
      status: "running"
    }
  });
});

router.use(authRoutes);
router.use(studentClassRoutes);
router.use(teacherClassRoutes);
router.use(lessonRoutes);
router.use(logRoutes);
router.use(codeLastDraftRoutes);
router.use(aiRoutes);
router.use(adminRoutes);

module.exports = router;
