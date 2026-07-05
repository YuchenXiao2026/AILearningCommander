const express = require("express");
const {
  ACCOUNT_INVITATION_ROLES,
  appendOperationLog,
  assignClassMemberByAdmin,
  createClassByAdmin,
  createInvitationCode,
  createUserByAdmin,
  createUsersByAdmin,
  findExistingUsernames,
  getAdminClasses,
  getAdminInvitationCodes,
  getAdminUsers,
  moveStudentBetweenClassesByAdmin,
  setClassActiveByAdmin,
  setUserActiveByAdmin,
  updateClassByAdmin,
  updateInvitationCode,
  updateUserByAdmin
} = require("../database");
const { requirePermission } = require("./auth-middleware");
const {
  ADMIN_BATCH_HEADERS,
  baseBatchResponse,
  batchSummary,
  createWorkbookBuffer,
  isPreviewExpired,
  normalizeCell,
  readBatchWorkbook
} = require("../services/batch-accounts");
const { localInputToUtcTimestamp } = require("../utils/time");

const router = express.Router();
const allowedAccountRoles = new Set(["student", "teacher", "admin"]);
const allowedBatchAccountRoles = new Set(["student", "teacher"]);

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

function hasRequiredStrings(body, fields) {
  return fields.every(
    (field) => typeof body[field] === "string" && body[field].trim()
  );
}

function parseRequiredExpiredAt(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  return localInputToUtcTimestamp(value.trim());
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function normalizeOptionalString(value, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function normalizeAdminUserInput(body, { requirePassword }) {
  const requiredFields = requirePassword
    ? ["username", "password", "school_name", "province", "real_name", "role"]
    : ["username", "school_name", "province", "real_name", "role", "expired_at"];

  if (!hasRequiredStrings(body, requiredFields)) {
    return {
      error: "Please complete all account fields."
    };
  }

  if (!allowedAccountRoles.has(body.role)) {
    return {
      error: "Please select a valid role."
    };
  }

  const expiredAt = parseRequiredExpiredAt(body.expired_at);
  if (body.expired_at && !expiredAt) {
    return {
      error: "Please provide a valid expiration time."
    };
  }

  return {
    value: {
      username: body.username.trim(),
      password: requirePassword ? body.password : undefined,
      school_name: body.school_name.trim(),
      province: body.province.trim(),
      real_name: body.real_name.trim(),
      role: body.role,
      invitation_code: normalizeOptionalString(body.invitation_code, "ADMIN-CREATED"),
      expired_at: expiredAt,
      is_active: Boolean(body.is_active)
    }
  };
}

function normalizeInvitationCodeInput(body) {
  if (
    !hasRequiredStrings(body, [
      "invitation_code",
      "role_category",
      "school",
      "province",
      "inviter"
    ])
  ) {
    return {
      error: "Please complete all invitation code fields."
    };
  }

  const roleCategory = body.role_category.trim().toLowerCase();
  if (!ACCOUNT_INVITATION_ROLES.has(roleCategory)) {
    return {
      error: "Please select a valid invitation code role."
    };
  }

  return {
    value: {
      invitation_code: body.invitation_code.trim(),
      role_category: roleCategory,
      school: body.school.trim(),
      province: body.province.trim(),
      inviter: body.inviter.trim()
    }
  };
}

function normalizeAdminClassInput(body) {
  if (!hasRequiredStrings(body, ["class_name", "school", "province"])) {
    return {
      error: "Please complete all class fields."
    };
  }

  return {
    value: {
      class_name: body.class_name.trim(),
      school: body.school.trim(),
      province: body.province.trim(),
      teacher_user_id: parseId(body.teacher_user_id),
      is_active: Boolean(body.is_active)
    }
  };
}

async function appendAdminOperationLog(req, operation_type, details = {}, targets = {}) {
  await appendOperationLog({
    actor_user_id: req.user.id,
    target_user_id: targets.target_user_id || null,
    target_class_id: targets.target_class_id || null,
    operation_type,
    details
  });
}

async function validateBatchRows(inputRows) {
  const rows = inputRows
    .map((sourceRow, index) => ({
      row_number: index + 2,
      username: normalizeCell(sourceRow.username || sourceRow.Username),
      password: normalizeCell(sourceRow.password || sourceRow.Password),
      school_name: normalizeCell(sourceRow.school_name || sourceRow.School),
      province: normalizeCell(sourceRow.province || sourceRow.Province),
      real_name: normalizeCell(sourceRow.real_name || sourceRow["Real Name"]),
      role: normalizeCell(sourceRow.role || sourceRow.Role).toLowerCase(),
      invitation_code: normalizeCell(
        sourceRow.invitation_code || sourceRow["Invitation Code"] || "BATCH-CREATED"
      ) || "BATCH-CREATED",
      errors: []
    }))
    .filter((row) =>
      ADMIN_BATCH_HEADERS.some((field) => field !== "invitation_code" && row[field])
    );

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

    if (!row.school_name) {
      row.errors.push("缺少学校");
    }

    if (!row.province) {
      row.errors.push("缺少省份");
    }

    if (!row.real_name) {
      row.errors.push("缺少真实姓名");
    }

    if (!row.role) {
      row.errors.push("缺少身份");
    } else if (!allowedBatchAccountRoles.has(row.role)) {
      row.errors.push("身份只能是 student 或 teacher");
    }

    if (row.username && usernameCounts.get(row.username) > 1) {
      row.errors.push("表格内用户名重复");
    }

    if (existingUsernames.has(row.username)) {
      row.errors.push("用户名已存在");
    }
  });

  return rows.map((row) => ({
    ...row,
    is_valid: row.errors.length === 0
  }));
}

router.get("/admin/users", requirePermission("users.manage"), async (req, res) => {
  try {
    const users = await getAdminUsers();
    sendJson(res, 200, "ok", { users });
  } catch (error) {
    sendServerError(res, "Unable to load users.");
  }
});

router.post("/admin/users", requirePermission("users.manage"), async (req, res) => {
  const normalized = normalizeAdminUserInput(req.body, { requirePassword: true });
  if (normalized.error) {
    sendBadRequest(res, normalized.error);
    return;
  }

  try {
    const user = await createUserByAdmin(normalized.value);

    await appendAdminOperationLog(req, "admin_user_create", {
      role: user.role,
      is_active: normalized.value.is_active
    }, {
      target_user_id: user.id
    });

    sendJson(res, 201, "User created.", {
      user
    });
  } catch (error) {
    sendJson(
      res,
      error.code === "SQLITE_CONSTRAINT" ? 409 : 500,
      error.code === "SQLITE_CONSTRAINT"
        ? "That username is already in use."
        : "Unable to create user."
    );
  }
});

router.get("/admin/batch-users/template", requirePermission("users.batchCreate"), (req, res) => {
  const fileBuffer = createWorkbookBuffer(
    ADMIN_BATCH_HEADERS,
    [
      [
        "student001",
        "ChangeMe123",
        "示例学校",
        "示例省份",
        "学生姓名",
        "student",
        "BATCH-CREATED"
      ],
      [
        "teacher001",
        "ChangeMe123",
        "示例学校",
        "示例省份",
        "教师姓名",
        "teacher",
        "BATCH-CREATED"
      ]
    ],
    "batch_accounts"
  );

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="batch-account-template.xlsx"'
  );
  res.send(fileBuffer);
});

router.post("/admin/batch-users/preview", requirePermission("users.batchCreate"), async (req, res) => {
  if (
    typeof req.body.file_base64 !== "string" ||
    !req.body.file_base64.trim()
  ) {
    res.status(400).json({
      success: false,
      message: "Please upload an xlsx file.",
      data: null
    });
    return;
  }

  try {
    const parsedRows = readBatchWorkbook(req.body.file_base64);
    const rows = await validateBatchRows(parsedRows);

    if (!rows.length) {
      res.status(400).json({
        success: false,
        message: "没有找到账号数据。",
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
    res.status(400).json({
      success: false,
      message: "Unable to read the xlsx file.",
      data: null
    });
  }
});

router.post("/admin/batch-users/confirm", requirePermission("users.batchCreate"), async (req, res) => {
  if (!Array.isArray(req.body.rows)) {
    res.status(400).json({
      success: false,
      message: "Batch account rows are required.",
      data: null
    });
    return;
  }

  if (isPreviewExpired(req.body.preview_checked_at)) {
    res.status(409).json({
      success: false,
      message: "Preview check has expired. Please run the check again.",
      data: null
    });
    return;
  }

  try {
    const rows = await validateBatchRows(req.body.rows);
    const summary = batchSummary(rows);

    if (!rows.length) {
      res.status(400).json({
        success: false,
        message: "没有找到账号数据。",
        data: null
      });
      return;
    }

    if (summary.error_count > 0) {
      res.status(400).json({
        success: false,
        message: "Please fix all row errors before creating accounts.",
        data: {
          rows,
          summary
        }
      });
      return;
    }

    const createdUsers = await createUsersByAdmin(
      rows.map((row) => ({
        username: row.username,
        password: row.password,
        school_name: row.school_name,
        province: row.province,
        real_name: row.real_name,
        role: row.role,
        invitation_code: row.invitation_code || "BATCH-CREATED",
        expired_at: null,
        is_active: true
      }))
    );

    res.status(201).json({
      success: true,
      message: "Batch accounts created.",
      data: {
        created_users: createdUsers,
        summary: {
          created_count: createdUsers.length,
          failed_count: 0
        }
      }
    });
  } catch (error) {
    res.status(error.code === "SQLITE_CONSTRAINT" ? 409 : 500).json({
      success: false,
      message:
        error.code === "SQLITE_CONSTRAINT"
          ? "One or more usernames are already in use."
          : "Unable to create batch accounts.",
      data: null
    });
  }
});

router.patch("/admin/users/:userId", requirePermission("users.manage"), async (req, res) => {
  const normalized = normalizeAdminUserInput(req.body, { requirePassword: false });
  if (normalized.error) {
    sendBadRequest(res, normalized.error);
    return;
  }

  try {
    const targetUserId = Number(req.params.userId);
    const wasUpdated = await updateUserByAdmin(targetUserId, normalized.value);

    if (!wasUpdated) {
      sendNotFound(res, "User was not found.");
      return;
    }

    await appendAdminOperationLog(req, "admin_user_update", {
      role: normalized.value.role,
      expired_at: normalized.value.expired_at
    }, {
      target_user_id: targetUserId
    });

    sendJson(res, 200, "User updated.");
  } catch (error) {
    sendJson(
      res,
      error.code === "SQLITE_CONSTRAINT" ? 409 : 500,
      error.code === "SQLITE_CONSTRAINT"
        ? "That username is already in use."
        : "Unable to update user."
    );
  }
});

router.patch("/admin/users/:userId/active", requirePermission("users.manage"), async (req, res) => {
  try {
    const targetUserId = Number(req.params.userId);
    const isActive = Boolean(req.body.is_active);
    const wasUpdated = await setUserActiveByAdmin(targetUserId, isActive);

    if (!wasUpdated) {
      sendNotFound(res, "User was not found.");
      return;
    }

    await appendAdminOperationLog(req, "admin_user_active_change", {
      is_active: isActive
    }, {
      target_user_id: targetUserId
    });

    sendJson(res, 200, isActive ? "User activated." : "User deactivated.");
  } catch (error) {
    sendServerError(res, "Unable to update user active state.");
  }
});

router.get("/admin/invitation-codes", requirePermission("invitationCodes.manage"), async (req, res) => {
  try {
    const invitationCodes = await getAdminInvitationCodes();
    sendJson(res, 200, "ok", {
      invitation_codes: invitationCodes
    });
  } catch (error) {
    sendServerError(res, "Unable to load invitation codes.");
  }
});

router.post("/admin/invitation-codes", requirePermission("invitationCodes.manage"), async (req, res) => {
  const normalized = normalizeInvitationCodeInput(req.body);
  if (normalized.error) {
    sendBadRequest(res, normalized.error);
    return;
  }

  try {
    const invitationCode = await createInvitationCode(normalized.value);

    await appendAdminOperationLog(req, "admin_invitation_create", {
      invitation_code_id: invitationCode.invitation_code_id,
      role_category: normalized.value.role_category
    });

    sendJson(res, 201, "Invitation code created.", {
      invitation_code: invitationCode
    });
  } catch (error) {
    sendJson(
      res,
      error.code === "SQLITE_CONSTRAINT" ? 409 : 400,
      error.code === "SQLITE_CONSTRAINT"
        ? "That invitation code already exists."
        : error.message
    );
  }
});

router.patch("/admin/invitation-codes/:invitationCodeId", requirePermission("invitationCodes.manage"), async (req, res) => {
  const normalized = normalizeInvitationCodeInput(req.body);
  if (normalized.error) {
    sendBadRequest(res, normalized.error);
    return;
  }

  try {
    const invitationCodeId = Number(req.params.invitationCodeId);
    const wasUpdated = await updateInvitationCode(invitationCodeId, normalized.value);

    if (!wasUpdated) {
      sendNotFound(res, "Invitation code was not found.");
      return;
    }

    await appendAdminOperationLog(req, "admin_invitation_update", {
      invitation_code_id: invitationCodeId,
      role_category: normalized.value.role_category
    });

    sendJson(res, 200, "Invitation code updated.");
  } catch (error) {
    sendJson(
      res,
      error.code === "SQLITE_CONSTRAINT" ? 409 : 400,
      error.code === "SQLITE_CONSTRAINT"
        ? "That invitation code already exists."
        : error.message
    );
  }
});

router.get("/admin/classes", requirePermission("classes.manage.all"), async (req, res) => {
  try {
    const classes = await getAdminClasses();
    sendJson(res, 200, "ok", { classes });
  } catch (error) {
    sendServerError(res, "Unable to load classes.");
  }
});

router.post("/admin/classes", requirePermission("classes.manage.all"), async (req, res) => {
  const normalized = normalizeAdminClassInput(req.body);
  if (normalized.error) {
    sendBadRequest(res, normalized.error);
    return;
  }

  try {
    const createdClass = await createClassByAdmin(normalized.value);

    await appendAdminOperationLog(req, "admin_class_create", {
      teacher_user_id: normalized.value.teacher_user_id
    }, {
      target_class_id: createdClass.class_id
    });

    sendJson(res, 201, "Class created.", {
      class: createdClass
    });
  } catch (error) {
    sendBadRequest(res, error.message);
  }
});

router.patch("/admin/classes/:classId", requirePermission("classes.manage.all"), async (req, res) => {
  const normalized = normalizeAdminClassInput(req.body);
  if (normalized.error) {
    sendBadRequest(res, normalized.error);
    return;
  }

  try {
    const classId = Number(req.params.classId);
    const wasUpdated = await updateClassByAdmin(classId, normalized.value);

    if (!wasUpdated) {
      sendNotFound(res, "Class was not found.");
      return;
    }

    await appendAdminOperationLog(req, "admin_class_update", {
      teacher_user_id: normalized.value.teacher_user_id,
      is_active: normalized.value.is_active
    }, {
      target_class_id: classId
    });

    sendJson(res, 200, "Class updated.");
  } catch (error) {
    sendBadRequest(res, error.message);
  }
});

router.patch("/admin/classes/:classId/active", requirePermission("classes.manage.all"), async (req, res) => {
  try {
    const classId = Number(req.params.classId);
    const isActive = Boolean(req.body.is_active);
    const wasUpdated = await setClassActiveByAdmin(classId, isActive);

    if (!wasUpdated) {
      sendNotFound(res, "Class was not found.");
      return;
    }

    await appendAdminOperationLog(req, "admin_class_active_change", {
      is_active: isActive
    }, {
      target_class_id: classId
    });

    sendJson(res, 200, isActive ? "Class activated." : "Class deactivated.");
  } catch (error) {
    sendServerError(res, "Unable to update class active state.");
  }
});

router.post("/admin/classes/:classId/members", requirePermission("classes.manage.all"), async (req, res) => {
  const userId = parseId(req.body.user_id);

  if (!userId || typeof req.body.class_role !== "string") {
    res.status(400).json({
      success: false,
      message: "user_id and class_role are required.",
      data: null
    });
    return;
  }

  try {
    const classId = Number(req.params.classId);
    await assignClassMemberByAdmin(classId, userId, req.body.class_role);
    await appendOperationLog({
      actor_user_id: req.user.id,
      target_user_id: userId,
      target_class_id: classId,
      operation_type: "admin_class_member_assign",
      details: {
        class_role: req.body.class_role
      }
    });

    res.status(201).json({
      success: true,
      message: "Class member assigned.",
      data: null
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
      data: null
    });
  }
});

router.post("/admin/classes/move-student", requirePermission("classes.manage.all"), async (req, res) => {
  const userId = parseId(req.body.user_id);
  const fromClassId = parseId(req.body.from_class_id);
  const toClassId = parseId(req.body.to_class_id);

  if (!userId || !fromClassId || !toClassId) {
    res.status(400).json({
      success: false,
      message: "user_id, from_class_id, and to_class_id are required.",
      data: null
    });
    return;
  }

  try {
    await moveStudentBetweenClassesByAdmin(userId, fromClassId, toClassId);
    await appendOperationLog({
      actor_user_id: req.user.id,
      target_user_id: userId,
      target_class_id: toClassId,
      operation_type: "admin_student_move",
      details: {
        from_class_id: fromClassId,
        to_class_id: toClassId
      }
    });

    res.json({
      success: true,
      message: "Student moved.",
      data: null
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
      data: null
    });
  }
});

module.exports = router;
