const crypto = require("crypto");

const { all, get, run } = require("./connection");

const CLASS_CODE_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function generateClassCode() {
  let code = "";

  for (let index = 0; index < 6; index += 1) {
    const randomIndex = crypto.randomInt(CLASS_CODE_CHARACTERS.length);
    code += CLASS_CODE_CHARACTERS[randomIndex];
  }

  return code;
}

async function assignUniqueClassCode(classId) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const classCode = generateClassCode();

    try {
      const result = await run(
        "UPDATE classes SET class_code = ?, updated_at = CURRENT_TIMESTAMP WHERE class_id = ?",
        [classCode, classId]
      );

      if (result.changes > 0) {
        return classCode;
      }
    } catch (error) {
      if (error.code !== "SQLITE_CONSTRAINT") {
        throw error;
      }
    }
  }

  throw new Error("Unable to generate a unique class code.");
}

async function createClass(classData) {
  const teacher = await get(
    "SELECT id, role FROM users WHERE id = ? AND is_active = 1",
    [classData.teacher_user_id]
  );

  if (!teacher || !["teacher", "admin"].includes(teacher.role)) {
    throw new Error("Only active teachers can create classes.");
  }

  const result = await run(
    `
      INSERT INTO classes (
        class_name,
        school,
        province,
        teacher_user_id
      )
      VALUES (?, ?, ?, ?)
    `,
    [
      classData.class_name,
      classData.school,
      classData.province,
      classData.teacher_user_id
    ]
  );

  await run(
    `
      INSERT OR IGNORE INTO class_members (
        class_id,
        user_id,
        class_role
      )
      VALUES (?, ?, ?)
    `,
    [result.id, classData.teacher_user_id, "teacher"]
  );

  const classCode = await assignUniqueClassCode(result.id);

  return {
    class_id: result.id,
    ...classData,
    is_active: true,
    class_code: classCode
  };
}

async function createClassByAdmin(classData) {
  if (classData.teacher_user_id) {
    const teacher = await get(
      "SELECT id, role FROM users WHERE id = ? AND role IN ('teacher', 'admin') AND is_active = 1",
      [classData.teacher_user_id]
    );

    if (!teacher) {
      throw new Error("Teacher user was not found or is not active.");
    }
  }

  const result = await run(
    `
      INSERT INTO classes (
        class_name,
        school,
        province,
        teacher_user_id
      )
      VALUES (?, ?, ?, ?)
    `,
    [
      classData.class_name,
      classData.school,
      classData.province,
      classData.teacher_user_id || null
    ]
  );

  if (classData.teacher_user_id) {
    await assignClassMemberByAdmin(
      result.id,
      classData.teacher_user_id,
      "teacher"
    );
  }

  const classCode = await assignUniqueClassCode(result.id);

  return {
    class_id: result.id,
    ...classData,
    teacher_user_id: classData.teacher_user_id || null,
    is_active: 1,
    is_deleted: 0,
    class_code: classCode
  };
}

async function getAdminClasses() {
  return all(`
    SELECT
      c.class_id,
      c.class_name,
      c.school,
      c.province,
      c.class_code,
      c.teacher_user_id,
      teacher.real_name AS teacher_name,
      c.is_active,
      c.is_deleted,
      c.created_at,
      c.deleted_at,
      COUNT(DISTINCT CASE WHEN cm.class_role = 'student' AND cm.is_active = 1 THEN cm.user_id END) AS student_count
    FROM classes c
    LEFT JOIN users teacher ON teacher.id = c.teacher_user_id
    LEFT JOIN class_members cm ON cm.class_id = c.class_id
    WHERE c.is_deleted = 0
    GROUP BY c.class_id
    ORDER BY c.is_active DESC, c.created_at DESC
  `);
}

async function updateClassByAdmin(classId, classData) {
  if (classData.teacher_user_id) {
    const teacher = await get(
      "SELECT id, role FROM users WHERE id = ? AND role IN ('teacher', 'admin') AND is_active = 1",
      [classData.teacher_user_id]
    );

    if (!teacher) {
      throw new Error("Teacher user was not found or is not active.");
    }
  }

  const result = await run(
    `
      UPDATE classes
      SET class_name = ?,
          school = ?,
          province = ?,
          teacher_user_id = ?,
          is_active = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE class_id = ? AND is_deleted = 0
    `,
    [
      classData.class_name,
      classData.school,
      classData.province,
      classData.teacher_user_id || null,
      classData.is_active ? 1 : 0,
      classId
    ]
  );

  if (result.changes > 0 && classData.teacher_user_id) {
    await assignClassMemberByAdmin(
      classId,
      classData.teacher_user_id,
      "teacher"
    );
  }

  return result.changes > 0;
}

async function setClassActiveByAdmin(classId, isActive) {
  const result = await run(
    `
      UPDATE classes
      SET is_active = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE class_id = ? AND is_deleted = 0
    `,
    [isActive ? 1 : 0, classId]
  );

  return result.changes > 0;
}

async function assignClassMemberByAdmin(classId, userId, classRole) {
  const classRow = await get(
    "SELECT class_id FROM classes WHERE class_id = ? AND is_deleted = 0",
    [classId]
  );
  const user = await get(
    "SELECT id, role FROM users WHERE id = ? AND is_active = 1",
    [userId]
  );

  if (!classRow) {
    throw new Error("Class was not found.");
  }

  if (!user) {
    throw new Error("User was not found or is inactive.");
  }

  if (!["teacher", "student"].includes(classRole)) {
    throw new Error("Invalid class role.");
  }

  if (classRole === "teacher" && !["teacher", "admin"].includes(user.role)) {
    throw new Error("Only teacher or admin accounts can be assigned as class teachers.");
  }

  if (classRole === "student" && user.role !== "student") {
    throw new Error("Only student accounts can be assigned as class students.");
  }

  await run(
    `
      INSERT INTO class_members (
        class_id,
        user_id,
        class_role,
        is_active
      )
      VALUES (?, ?, ?, 1)
      ON CONFLICT(class_id, user_id) DO UPDATE SET
        class_role = excluded.class_role,
        is_active = 1,
        joined_at = CURRENT_TIMESTAMP
    `,
    [classId, userId, classRole]
  );

  if (classRole === "teacher") {
    await run(
      "UPDATE classes SET teacher_user_id = ?, updated_at = CURRENT_TIMESTAMP WHERE class_id = ?",
      [userId, classId]
    );
  }

  return true;
}

async function moveStudentBetweenClassesByAdmin(userId, fromClassId, toClassId) {
  const user = await get(
    "SELECT id, role FROM users WHERE id = ? AND role = 'student' AND is_active = 1",
    [userId]
  );

  if (!user) {
    throw new Error("Active student was not found.");
  }

  const fromClass = await get(
    "SELECT class_id FROM classes WHERE class_id = ? AND is_deleted = 0",
    [fromClassId]
  );
  const toClass = await get(
    "SELECT class_id FROM classes WHERE class_id = ? AND is_deleted = 0",
    [toClassId]
  );

  if (!fromClass) {
    throw new Error("Source class was not found.");
  }

  if (!toClass) {
    throw new Error("Target class was not found.");
  }

  if (fromClassId === toClassId) {
    throw new Error("Source and target classes must be different.");
  }

  const result = await run(
    `
      UPDATE class_members
      SET is_active = 0
      WHERE class_id = ?
        AND user_id = ?
        AND class_role = 'student'
        AND is_active = 1
    `,
    [fromClassId, userId]
  );

  if (result.changes === 0) {
    throw new Error("Student is not active in the source class.");
  }

  await assignClassMemberByAdmin(toClassId, userId, "student");

  return true;
}

async function getTeacherClasses(teacherUserId) {
  return all(
    `
      SELECT
        c.class_id,
        c.class_name,
        c.school,
        c.province,
        c.class_code,
        c.is_active,
        c.is_deleted,
        c.created_at,
        COUNT(DISTINCT CASE WHEN cm.class_role = 'student' THEN cm.user_id END) AS student_count
      FROM classes c
      LEFT JOIN class_members cm ON cm.class_id = c.class_id AND cm.is_active = 1
      WHERE c.teacher_user_id = ? AND c.is_deleted = 0
      GROUP BY c.class_id
      ORDER BY c.created_at DESC
    `,
    [teacherUserId]
  );
}

async function archiveTeacherClass(classId, teacherUserId) {
  const result = await run(
    `
      UPDATE classes
      SET is_active = 0,
          updated_at = CURRENT_TIMESTAMP
      WHERE class_id = ? AND teacher_user_id = ? AND is_deleted = 0
    `,
    [classId, teacherUserId]
  );

  return result.changes > 0;
}

async function restoreTeacherClass(classId, teacherUserId) {
  const result = await run(
    `
      UPDATE classes
      SET is_active = 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE class_id = ? AND teacher_user_id = ? AND is_deleted = 0
    `,
    [classId, teacherUserId]
  );

  return result.changes > 0;
}

async function deleteTeacherClass(classId, teacherUserId) {
  const result = await run(
    `
      UPDATE classes
      SET is_deleted = 1,
          is_active = 0,
          deleted_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      WHERE class_id = ? AND teacher_user_id = ? AND is_active = 0
    `,
    [classId, teacherUserId]
  );

  return result.changes > 0;
}

async function getTeacherClassOverview(classId, teacherUserId) {
  const classRow = await get(
    `
      SELECT class_id, class_name, school, province, class_code, is_active, is_deleted
      FROM classes
      WHERE class_id = ? AND teacher_user_id = ? AND is_deleted = 0
    `,
    [classId, teacherUserId]
  );

  if (!classRow) {
    throw new Error("Class was not found for this teacher.");
  }

  const students = await all(
    `
      SELECT
        u.id AS user_id,
        u.username,
        u.real_name,
        u.is_active,
        cm.joined_at,
        COUNT(slp.student_lesson_progress_id) AS touched_lesson_count,
        COALESCE(MAX(slp.last_opened_at), '') AS last_opened_at,
        COALESCE(AVG(slp.progress_percent), 0) AS average_progress_percent
      FROM class_members cm
      JOIN users u ON u.id = cm.user_id
      LEFT JOIN student_lesson_progress slp ON slp.user_id = u.id
      WHERE cm.class_id = ? AND cm.class_role = 'student' AND cm.is_active = 1
      GROUP BY u.id
      ORDER BY u.username
    `,
    [classId]
  );

  return {
    class: classRow,
    students
  };
}

async function getStudentClasses(studentUserId) {
  const student = await get(
    "SELECT id, role FROM users WHERE id = ? AND role = 'student' AND is_active = 1",
    [studentUserId]
  );

  if (!student) {
    throw new Error("Only active students can view enrolled classes.");
  }

  return all(
    `
      SELECT
        c.class_id,
        c.class_name,
        c.school,
        c.province,
        c.class_code,
        c.teacher_user_id,
        teacher.real_name AS teacher_name,
        cm.joined_at
      FROM class_members cm
      JOIN classes c ON c.class_id = cm.class_id
      LEFT JOIN users teacher ON teacher.id = c.teacher_user_id
      WHERE cm.user_id = ?
        AND cm.class_role = 'student'
        AND cm.is_active = 1
        AND c.is_active = 1
        AND c.is_deleted = 0
      ORDER BY cm.joined_at DESC
    `,
    [studentUserId]
  );
}

async function joinClassByCode(studentUserId, classCode) {
  const student = await get(
    "SELECT id, role FROM users WHERE id = ? AND role = 'student' AND is_active = 1",
    [studentUserId]
  );

  if (!student) {
    throw new Error("Only active students can join classes.");
  }

  const classRow = await get(
    `
      SELECT class_id, class_name, school, province, class_code
      FROM classes
      WHERE class_code = ? AND is_active = 1 AND is_deleted = 0
    `,
    [classCode]
  );

  if (!classRow) {
    throw new Error("Class code was not found.");
  }

  await run(
    `
      INSERT INTO class_members (
        class_id,
        user_id,
        class_role,
        is_active
      )
      VALUES (?, ?, 'student', 1)
      ON CONFLICT(class_id, user_id) DO UPDATE SET
        class_role = 'student',
        is_active = 1,
        joined_at = CURRENT_TIMESTAMP
    `,
    [classRow.class_id, studentUserId]
  );

  return classRow;
}

async function leaveStudentClass(studentUserId, classId) {
  const result = await run(
    `
      UPDATE class_members
      SET is_active = 0
      WHERE user_id = ?
        AND class_id = ?
        AND class_role = 'student'
        AND is_active = 1
    `,
    [studentUserId, classId]
  );

  return result.changes > 0;
}

module.exports = {
  archiveTeacherClass,
  assignClassMemberByAdmin,
  assignUniqueClassCode,
  createClass,
  createClassByAdmin,
  deleteTeacherClass,
  getAdminClasses,
  getStudentClasses,
  getTeacherClassOverview,
  getTeacherClasses,
  joinClassByCode,
  leaveStudentClass,
  moveStudentBetweenClassesByAdmin,
  restoreTeacherClass,
  setClassActiveByAdmin,
  updateClassByAdmin
};
