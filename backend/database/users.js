const { all, get, run } = require("./connection");
const { hashPassword, verifyPassword } = require("./passwords");
const { parseUtcTimestamp } = require("../utils/time");

async function runInTransaction(work) {
  await run("BEGIN TRANSACTION");

  try {
    const result = await work();
    await run("COMMIT");
    return result;
  } catch (error) {
    await run("ROLLBACK").catch(() => {});
    throw error;
  }
}

async function createUser(user) {
  const accountInvitationCode = await get(
    `
      SELECT invitation_code_id, role_category
      FROM invitation_codes
      WHERE invitation_code = ?
    `,
    [user.invitation_code]
  );
  const classCode = await get(
    "SELECT class_id FROM classes WHERE class_code = ? AND is_active = 1 AND is_deleted = 0",
    [user.invitation_code]
  );

  if (accountInvitationCode && accountInvitationCode.role_category !== user.role) {
    const error = new Error(
      `That invitation code is for ${accountInvitationCode.role_category} accounts.`
    );
    error.code = "INVITATION_ROLE_MISMATCH";
    throw error;
  }

  if (classCode?.class_id && user.role !== "student") {
    const error = new Error(
      "That class invitation code can only be used for student accounts."
    );
    error.code = "INVITATION_ROLE_MISMATCH";
    throw error;
  }

  const isActive =
    user.role === "admin" ||
    Boolean(accountInvitationCode) ||
    (user.role === "student" && Boolean(classCode));
  const passwordHash = await hashPassword(user.password);
  const result = await run(
    `
      INSERT INTO users (
        username,
        password_hash,
        school_name,
        province,
        real_name,
        role,
        invitation_code,
        expired_at,
        is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', '+1 year'), ?)
    `,
    [
      user.username,
      passwordHash,
      user.school_name,
      user.province,
      user.real_name,
      user.role,
      user.invitation_code,
      isActive ? 1 : 0
    ]
  );

  if (classCode?.class_id && user.role === "student") {
    await run(
      `
        INSERT OR IGNORE INTO class_members (
          class_id,
          user_id,
          class_role
        )
        VALUES (?, ?, ?)
      `,
      [classCode.class_id, result.id, "student"]
    );
  }

  return {
    id: result.id,
    username: user.username,
    school_name: user.school_name,
    province: user.province,
    real_name: user.real_name,
    role: user.role,
    is_active: isActive
  };
}

async function authenticateUser(username, password) {
  const user = await get(
    `
      SELECT
        id,
        username,
        password_hash,
        school_name,
        province,
        real_name,
        role,
        expired_at,
        is_active
      FROM users
      WHERE username = ?
    `,
    [username]
  );

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return {
      status: "invalid"
    };
  }

  if (!user.is_active) {
    return {
      status: "inactive"
    };
  }

  if (parseUtcTimestamp(user.expired_at) <= new Date()) {
    return {
      status: "expired"
    };
  }

  return {
    status: "authenticated",
    user: {
      id: user.id,
      username: user.username,
      school_name: user.school_name,
      province: user.province,
      real_name: user.real_name,
      role: user.role
    }
  };
}

async function changeUserPassword(username, oldPassword, newPassword) {
  const user = await get(
    `
      SELECT id, password_hash
      FROM users
      WHERE username = ?
    `,
    [username]
  );

  if (!user || !(await verifyPassword(oldPassword, user.password_hash))) {
    return false;
  }

  const passwordHash = await hashPassword(newPassword);
  const result = await run(
    "UPDATE users SET password_hash = ? WHERE id = ?",
    [passwordHash, user.id]
  );

  return result.changes > 0;
}

async function activateUser(username) {
  const result = await run(
    "UPDATE users SET is_active = 1 WHERE username = ?",
    [username]
  );

  return result.changes > 0;
}

async function getAdminUsers() {
  return all(`
    SELECT
      id,
      username,
      school_name,
      province,
      real_name,
      role,
      invitation_code,
      created_at,
      expired_at,
      is_active
    FROM users
    ORDER BY is_active ASC, created_at DESC
  `);
}

async function createUserByAdmin(user) {
  const passwordHash = await hashPassword(user.password);
  const result = await run(
    `
      INSERT INTO users (
        username,
        password_hash,
        school_name,
        province,
        real_name,
        role,
        invitation_code,
        expired_at,
        is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now', '+1 year')), ?)
    `,
    [
      user.username,
      passwordHash,
      user.school_name,
      user.province,
      user.real_name,
      user.role,
      user.invitation_code || "ADMIN-CREATED",
      user.expired_at || null,
      user.is_active ? 1 : 0
    ]
  );

  return {
    id: result.id,
    username: user.username,
    school_name: user.school_name,
    province: user.province,
    real_name: user.real_name,
    role: user.role,
    invitation_code: user.invitation_code || "ADMIN-CREATED",
    is_active: user.is_active ? 1 : 0
  };
}

async function updateUserByAdmin(userId, userData) {
  const result = await run(
    `
      UPDATE users
      SET username = ?,
          school_name = ?,
          province = ?,
          real_name = ?,
          role = ?,
          expired_at = ?,
          is_active = ?
      WHERE id = ?
    `,
    [
      userData.username,
      userData.school_name,
      userData.province,
      userData.real_name,
      userData.role,
      userData.expired_at,
      userData.is_active ? 1 : 0,
      userId
    ]
  );

  return result.changes > 0;
}

async function setUserActiveByAdmin(userId, isActive) {
  const result = await run(
    "UPDATE users SET is_active = ? WHERE id = ?",
    [isActive ? 1 : 0, userId]
  );

  return result.changes > 0;
}

async function findExistingUsernames(usernames) {
  const uniqueUsernames = [...new Set(
    usernames
      .filter((username) => typeof username === "string")
      .map((username) => username.trim())
      .filter(Boolean)
  )];

  if (!uniqueUsernames.length) {
    return new Set();
  }

  const placeholders = uniqueUsernames.map(() => "?").join(", ");
  const rows = await all(
    `
      SELECT username
      FROM users
      WHERE username IN (${placeholders})
    `,
    uniqueUsernames
  );

  return new Set(rows.map((row) => row.username));
}

async function createUsersByAdmin(users) {
  return runInTransaction(async () => {
    const createdUsers = [];

    for (const user of users) {
      const createdUser = await createUserByAdmin(user);
      createdUsers.push(createdUser);
    }

    return createdUsers;
  });
}

async function createPendingStudentsByTeacher(students) {
  return runInTransaction(async () => {
    const createdStudents = [];

    for (const student of students) {
      const createdStudent = await createUserByAdmin({
        username: student.username,
        password: student.password,
        school_name: student.school_name,
        province: student.province,
        real_name: student.real_name,
        role: "student",
        invitation_code: student.invitation_code || "TEACHER-BATCH",
        expired_at: null,
        is_active: false
      });
      createdStudents.push(createdStudent);
    }

    return createdStudents;
  });
}

module.exports = {
  activateUser,
  authenticateUser,
  changeUserPassword,
  createUser,
  createUserByAdmin,
  createPendingStudentsByTeacher,
  createUsersByAdmin,
  findExistingUsernames,
  getAdminUsers,
  setUserActiveByAdmin,
  updateUserByAdmin
};
