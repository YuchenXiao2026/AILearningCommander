const { getSessionUser } = require("../database");

const { hasAnyPermission, hasPermission } = require("./permissions");

const SESSION_COOKIE_NAME = "ai_coding_session";

function parseCookies(cookieHeader = "") {
  return cookieHeader.split(";").reduce((cookies, item) => {
    const [rawName, ...rawValue] = item.trim().split("=");

    if (!rawName) {
      return cookies;
    }

    cookies[rawName] = decodeURIComponent(rawValue.join("="));
    return cookies;
  }, {});
}

function getSessionId(req) {
  return parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
}

function sessionCookie(sessionId) {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    secureFlag
  ]
    .filter(Boolean)
    .join("; ");
}

function clearSessionCookie() {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return [
    `${SESSION_COOKIE_NAME}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0",
    secureFlag
  ]
    .filter(Boolean)
    .join("; ");
}

async function requireLogin(req, res, next) {
  try {
    const user = await getSessionUser(getSessionId(req));

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Please log in.",
        data: null
      });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function requireRole(...roles) {
  return [
    requireLogin,
    (req, res, next) => {
      if (!roles.includes(req.user.role)) {
        res.status(403).json({
          success: false,
          message: "You do not have permission to access this resource.",
          data: null
        });
        return;
      }

      next();
    }
  ];
}

function requirePermission(...permissions) {
  return [
    requireLogin,
    (req, res, next) => {
      const isAllowed =
        permissions.length === 1
          ? hasPermission(req.user, permissions[0])
          : hasAnyPermission(req.user, permissions);

      if (!isAllowed) {
        res.status(403).json({
          success: false,
          message: "You do not have permission to access this resource.",
          data: null
        });
        return;
      }

      next();
    }
  ];
}

module.exports = {
  clearSessionCookie,
  getSessionId,
  hasPermission,
  requireLogin,
  requirePermission,
  requireRole,
  sessionCookie
};
