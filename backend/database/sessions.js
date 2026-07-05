const crypto = require("crypto");

const { get, run } = require("./connection");
const { parseUtcTimestamp } = require("../utils/time");

async function createSession(userId) {
  const sessionId = crypto.randomBytes(32).toString("hex");

  await run(
    `
      INSERT INTO sessions (
        session_id,
        user_id,
        expires_at
      )
      VALUES (?, ?, datetime('now', '+7 days'))
    `,
    [sessionId, userId]
  );

  return sessionId;
}

async function getSessionUser(sessionId) {
  if (!sessionId) {
    return null;
  }

  await run("DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')");

  const sessionUser = await get(
    `
      SELECT
        u.id,
        u.username,
        u.school_name,
        u.province,
        u.real_name,
        u.role,
        u.expired_at,
        u.is_active
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.session_id = ?
        AND datetime(s.expires_at) > datetime('now')
    `,
    [sessionId]
  );

  if (!sessionUser || !sessionUser.is_active) {
    return null;
  }

  if (parseUtcTimestamp(sessionUser.expired_at) <= new Date()) {
    return null;
  }

  return {
    id: sessionUser.id,
    username: sessionUser.username,
    school_name: sessionUser.school_name,
    province: sessionUser.province,
    real_name: sessionUser.real_name,
    role: sessionUser.role
  };
}

async function destroySession(sessionId) {
  if (!sessionId) {
    return false;
  }

  const result = await run(
    "DELETE FROM sessions WHERE session_id = ?",
    [sessionId]
  );

  return result.changes > 0;
}

module.exports = {
  createSession,
  destroySession,
  getSessionUser
};
