const express = require("express");
const {
  appendOperationLog,
  authenticateUser,
  changeUserPassword,
  createSession,
  createUser,
  destroySession
} = require("../database");
const {
  clearSessionCookie,
  getSessionId,
  requireLogin,
  sessionCookie
} = require("./auth-middleware");

const router = express.Router();
const allowedRoles = new Set(["student", "teacher"]);

function hasRequiredFields(body, fields) {
  return fields.every(
    (field) => typeof body[field] === "string" && body[field].trim()
  );
}

router.post("/users", async (req, res) => {
  const requiredFields = [
    "username",
    "password",
    "school_name",
    "province",
    "real_name",
    "role",
    "invitation_code"
  ];

  if (!hasRequiredFields(req.body, requiredFields)) {
    res.status(400).json({
      success: false,
      message: "Please complete all account fields.",
      data: null
    });
    return;
  }

  if (!allowedRoles.has(req.body.role)) {
    res.status(400).json({
      success: false,
      message: "Please select a valid role.",
      data: null
    });
    return;
  }

  try {
    const user = await createUser({
      username: req.body.username.trim(),
      password: req.body.password,
      school_name: req.body.school_name.trim(),
      province: req.body.province.trim(),
      real_name: req.body.real_name.trim(),
      role: req.body.role,
      invitation_code: req.body.invitation_code.trim()
    });

    await appendOperationLog({
      actor_user_id: user.id,
      target_user_id: user.id,
      operation_type: "user_register",
      details: {
        role: user.role,
        invitation_code: req.body.invitation_code.trim()
      }
    });

    res.status(201).json({
      success: true,
      message: user.is_active
        ? "Account created and activated."
        : "Account created. An administrator must activate it before login.",
      data: {
        user
      }
    });
  } catch (error) {
    if (error.code === "INVITATION_ROLE_MISMATCH") {
      res.status(400).json({
        success: false,
        message: error.message,
        data: null
      });
      return;
    }

    if (error.code === "SQLITE_CONSTRAINT") {
      res.status(409).json({
        success: false,
        message: "That username is already in use.",
        data: null
      });
      return;
    }

    console.error("Failed to create user:", error);
    res.status(500).json({
      success: false,
      message: "Unable to create account.",
      data: null
    });
  }
});

router.post("/login", async (req, res) => {
  if (!hasRequiredFields(req.body, ["username", "password"])) {
    res.status(400).json({
      success: false,
      message: "Username and password are required.",
      data: null
    });
    return;
  }

  try {
    const authentication = await authenticateUser(
      req.body.username.trim(),
      req.body.password
    );

    if (authentication.status === "invalid") {
      res.status(401).json({
        success: false,
        message: "Incorrect username or password.",
        data: null
      });
      return;
    }

    if (authentication.status === "inactive") {
      res.status(403).json({
        success: false,
        message: "Your account is waiting for administrator approval.",
        data: null
      });
      return;
    }

    if (authentication.status === "expired") {
      res.status(403).json({
        success: false,
        message: "Your account has expired. Please contact an administrator.",
        data: null
      });
      return;
    }

    const sessionId = await createSession(authentication.user.id);
    await appendOperationLog({
      actor_user_id: authentication.user.id,
      target_user_id: authentication.user.id,
      operation_type: "user_login",
      details: {
        role: authentication.user.role
      }
    });
    res.setHeader("Set-Cookie", sessionCookie(sessionId));
    res.json({
      success: true,
      message: "Login successful.",
      data: {
        user: authentication.user
      }
    });
  } catch (error) {
    console.error("Failed to log in:", error);
    res.status(500).json({
      success: false,
      message: "Unable to log in.",
      data: null
    });
  }
});

router.post("/change-password", async (req, res) => {
  if (!hasRequiredFields(req.body, ["username", "old_password", "new_password", "confirm_password"])) {
    res.status(400).json({
      success: false,
      message: "Please complete all password fields.",
      data: null
    });
    return;
  }

  if (req.body.new_password !== req.body.confirm_password) {
    res.status(400).json({
      success: false,
      message: "The new passwords do not match.",
      data: null
    });
    return;
  }

  try {
    const didChange = await changeUserPassword(
      req.body.username.trim(),
      req.body.old_password,
      req.body.new_password
    );

    if (!didChange) {
      res.status(401).json({
        success: false,
        message: "Username or old password is incorrect.",
        data: null
      });
      return;
    }

    await appendOperationLog({
      actor_user_id: null,
      target_user_id: null,
      operation_type: "password_change",
      details: {
        username: req.body.username.trim()
      }
    });

    res.json({
      success: true,
      message: "Password changed.",
      data: null
    });
  } catch (error) {
    console.error("Failed to change password:", error);
    res.status(500).json({
      success: false,
      message: "Unable to change password.",
      data: null
    });
  }
});

router.get("/me", requireLogin, (req, res) => {
  res.json({
    success: true,
    message: "ok",
    data: {
      user: req.user
    }
  });
});

router.post("/logout", requireLogin, async (req, res) => {
  try {
    await destroySession(getSessionId(req));
    await appendOperationLog({
      actor_user_id: req.user.id,
      target_user_id: req.user.id,
      operation_type: "user_logout",
      details: {}
    });
    res.setHeader("Set-Cookie", clearSessionCookie());
    res.json({
      success: true,
      message: "Logged out.",
      data: null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to log out.",
      data: null
    });
  }
});

module.exports = router;
