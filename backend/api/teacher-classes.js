const express = require("express");
const {
  appendOperationLog,
  archiveTeacherClass,
  createClass,
  createPendingStudentsByTeacher,
  deleteTeacherClass,
  findExistingUsernames,
  getTeacherClassOverview,
  getTeacherClasses,
  restoreTeacherClass
} = require("../database");
const { requirePermission } = require("./auth-middleware");
const {
  TEACHER_BATCH_HEADERS,
  baseBatchResponse,
  batchSummary,
  createWorkbookBuffer,
  isPreviewExpired,
  normalizeCell,
  readBatchWorkbook
} = require("../services/batch-accounts");

const router = express.Router();
const TEACHER_BATCH_LIMIT = 100;

function sendJson(res, status, message, data = null) {
  res.status(status).json({
    success: status < 400,
    message,
    data
  });
}

function sendBadRequest(res, message) {
  sendJson(res, 400, message);
}

function sendNotFound(res, message) {
  sendJson(res, 404, message);
}

function sendServerError(res, message) {
  sendJson(res, 500, message);
}

function hasRequiredFields(body, fields) {
  return fields.every(
    (field) => typeof body[field] === "string" && body[field].trim()
  );
}

async function appendTeacherOperationLog(req, operation_type, details = {}, target_class_id = null) {
  await appendOperationLog({
    actor_user_id: req.user.id,
    target_class_id,
    operation_type,
    details
  });
}

async function handleTeacherClassStateChange(req, res, options) {
  try {
    const classId = Number(req.params.classId);
    const wasUpdated = await options.dbMethod(classId, req.user.id);

    if (!wasUpdated) {
      sendNotFound(res, options.notFoundMessage);
      return;
    }

    await appendTeacherOperationLog(req, options.operationType, {}, classId);
    sendJson(res, 200, options.successMessage);
  } catch (error) {
    sendServerError(res, options.errorMessage);
  }
}

async function validateTeacherBatchRows(inputRows, teacherUser) {
  const rows = inputRows
    .map((sourceRow, index) => {
      const role = normalizeCell(sourceRow.role || sourceRow.Role).toLowerCase();

      return {
        row_number: index + 2,
        username: normalizeCell(sourceRow.username || sourceRow.Username),
        password: normalizeCell(sourceRow.password || sourceRow.Password),
        real_name: normalizeCell(sourceRow.real_name || sourceRow["Real Name"]),
        school_name: normalizeCell(sourceRow.school_name || sourceRow.School) || teacherUser.school_name,
        province: normalizeCell(sourceRow.province || sourceRow.Province) || teacherUser.province,
        role: role || "student",
        invitation_code: normalizeCell(
          sourceRow.invitation_code || sourceRow["Invitation Code"] || "TEACHER-BATCH"
        ) || "TEACHER-BATCH",
        errors: []
      };
    })
    .filter((row) => row.username || row.password || row.real_name);

  const usernameCounts = new Map();
  rows.forEach((row) => {
    if (row.username) {
      usernameCounts.set(row.username, (usernameCounts.get(row.username) || 0) + 1);
    }
  });
  const existingUsernames = await findExistingUsernames(rows.map((row) => row.username));

  rows.forEach((row) => {
    if (!row.username) {
      row.errors.push("缺少用户名");
    }

    if (!row.password) {
      row.errors.push("缺少密码");
    }

    if (!row.real_name) {
      row.errors.push("缺少真实姓名");
    }

    if (row.role !== "student") {
      row.errors.push("教师批量创建只能使用 student");
    }

    if (row.username && usernameCounts.get(row.username) > 1) {
      row.errors.push("表格内用户名重复");
    }

    if (existingUsernames.has(row.username)) {
      row.errors.push("用户名已存在");
    }

    if (rows.length > TEACHER_BATCH_LIMIT) {
      row.errors.push(`一次最多创建 ${TEACHER_BATCH_LIMIT} 个学生账号`);
    }
  });

  return rows.map((row) => ({
    ...row,
    is_valid: row.errors.length === 0
  }));
}

router.get("/teacher/classes", requirePermission("classes.manage.own"), async (req, res) => {
  try {
    const classes = await getTeacherClasses(req.user.id);
    sendJson(res, 200, "ok", { classes });
  } catch (error) {
    console.error("Failed to load teacher classes:", error);
    sendServerError(res, "Unable to load classes.");
  }
});

router.post("/teacher/classes", requirePermission("classes.manage.own"), async (req, res) => {
  if (!hasRequiredFields(req.body, ["class_name", "school", "province"])) {
    sendBadRequest(res, "Please complete all class fields.");
    return;
  }

  try {
    const createdClass = await createClass({
      class_name: req.body.class_name.trim(),
      school: req.body.school.trim(),
      province: req.body.province.trim(),
      teacher_user_id: req.user.id
    });

    await appendTeacherOperationLog(req, "teacher_class_create", {}, createdClass.class_id);
    sendJson(res, 201, "Class created.", {
      class: createdClass
    });
  } catch (error) {
    sendBadRequest(res, error.message);
  }
});

router.patch("/teacher/classes/:classId/archive", requirePermission("classes.manage.own"), async (req, res) => {
  await handleTeacherClassStateChange(req, res, {
    dbMethod: archiveTeacherClass,
    operationType: "teacher_class_archive",
    notFoundMessage: "Class was not found for this teacher.",
    successMessage: "Class archived.",
    errorMessage: "Unable to archive class."
  });
});

router.patch("/teacher/classes/:classId/restore", requirePermission("classes.manage.own"), async (req, res) => {
  await handleTeacherClassStateChange(req, res, {
    dbMethod: restoreTeacherClass,
    operationType: "teacher_class_restore",
    notFoundMessage: "Class was not found for this teacher.",
    successMessage: "Class restored.",
    errorMessage: "Unable to restore class."
  });
});

router.delete("/teacher/classes/:classId", requirePermission("classes.manage.own"), async (req, res) => {
  await handleTeacherClassStateChange(req, res, {
    dbMethod: deleteTeacherClass,
    operationType: "teacher_class_delete",
    notFoundMessage: "Class was not found, or it must be archived before deletion.",
    successMessage: "Class deleted.",
    errorMessage: "Unable to delete class."
  });
});

router.get("/teacher/classes/:classId/overview", requirePermission("classes.manage.own"), async (req, res) => {
  try {
    const overview = await getTeacherClassOverview(
      Number(req.params.classId),
      req.user.id
    );

    sendJson(res, 200, "ok", overview);
  } catch (error) {
    sendNotFound(res, error.message);
  }
});

router.get("/teacher/batch-students/template", requirePermission("students.batchCreate.own"), async (req, res) => {
  try {
    const fileBuffer = createWorkbookBuffer(
      TEACHER_BATCH_HEADERS,
      [
        [
          "student001",
          "ChangeMe123",
          "学生姓名",
          req.user.school_name,
          req.user.province,
          "TEACHER-BATCH"
        ]
      ],
      "batch_students"
    );

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="teacher-batch-students-template.xlsx"'
    );
    res.send(fileBuffer);
  } catch (error) {
    sendServerError(res, "Unable to create batch student template.");
  }
});

router.post("/teacher/batch-students/preview", requirePermission("students.batchCreate.own"), async (req, res) => {
  if (
    typeof req.body.file_base64 !== "string" ||
    !req.body.file_base64.trim()
  ) {
    sendBadRequest(res, "Please upload an xlsx file.");
    return;
  }

  try {
    const parsedRows = readBatchWorkbook(req.body.file_base64);
    const rows = await validateTeacherBatchRows(parsedRows, req.user);

    if (!rows.length) {
      res.status(400).json({
        success: false,
        message: "没有找到学生账号数据。",
        data: null
      });
      return;
    }

    res.json({
      success: true,
      message: "ok",
      data: baseBatchResponse(rows)
    });
  } catch (error) {
    sendBadRequest(res, "Unable to read the xlsx file.");
  }
});

router.post("/teacher/batch-students/confirm", requirePermission("students.batchCreate.own"), async (req, res) => {
  if (!Array.isArray(req.body.rows)) {
    sendBadRequest(res, "Batch student rows are required.");
    return;
  }

  if (isPreviewExpired(req.body.preview_checked_at)) {
    sendJson(res, 409, "Preview check has expired. Please run the check again.");
    return;
  }

  try {
    const rows = await validateTeacherBatchRows(req.body.rows, req.user);
    const summary = batchSummary(rows);

    if (!rows.length) {
      res.status(400).json({
        success: false,
        message: "没有找到学生账号数据。",
        data: null
      });
      return;
    }

    if (summary.error_count > 0) {
      sendJson(res, 400, "Please fix all row errors before creating accounts.", {
        rows,
        summary
      });
      return;
    }

    const createdStudents = await createPendingStudentsByTeacher(rows);
    await appendTeacherOperationLog(req, "teacher_batch_students_create", {
      created_count: createdStudents.length
    });

    sendJson(res, 201, "Batch student accounts created for approval.", {
      created_students: createdStudents,
      summary: {
        created_count: createdStudents.length,
        pending_approval_count: createdStudents.length,
        failed_count: 0
      }
    });
  } catch (error) {
    sendJson(
      res,
      error.code === "SQLITE_CONSTRAINT" ? 409 : 500,
      error.code === "SQLITE_CONSTRAINT"
        ? "One or more usernames are already in use."
        : "Unable to create batch student accounts."
    );
  }
});

module.exports = router;
