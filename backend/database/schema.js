const { all, exec, get, run } = require("./connection");
const { assignUniqueClassCode } = require("./classes");

async function initializeDatabase() {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      school_name TEXT NOT NULL,
      province TEXT NOT NULL,
      real_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
      invitation_code TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expired_at TEXT NOT NULL DEFAULT (datetime('now', '+1 year')),
      is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1))
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS classes (
      class_id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_name TEXT NOT NULL,
      school TEXT NOT NULL,
      province TEXT NOT NULL,
      class_code TEXT UNIQUE CHECK (class_code IS NULL OR length(class_code) = 6),
      teacher_user_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      is_deleted INTEGER NOT NULL DEFAULT 0 CHECK (is_deleted IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      deleted_at TEXT,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (teacher_user_id) REFERENCES users(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS invitation_codes (
      invitation_code_id INTEGER PRIMARY KEY AUTOINCREMENT,
      invitation_code TEXT NOT NULL UNIQUE CHECK (length(invitation_code) <= 20),
      role_category TEXT NOT NULL DEFAULT 'student' CHECK (role_category IN ('student', 'teacher')),
      school TEXT NOT NULL,
      province TEXT NOT NULL,
      inviter TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS class_members (
      class_member_id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      class_role TEXT NOT NULL CHECK (class_role IN ('teacher', 'student')),
      joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      UNIQUE (class_id, user_id),
      FOREIGN KEY (class_id) REFERENCES classes(class_id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS lessons (
      lesson_id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_title TEXT NOT NULL,
      lesson_description TEXT,
      lesson_order INTEGER NOT NULL,
      estimated_minutes INTEGER,
      difficulty_level TEXT,
      learning_objectives TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS lesson_content (
      lesson_content_id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER NOT NULL,
      content_type TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      content_title TEXT,
      content_body TEXT,
      config_json TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (lesson_id, content_type, sort_order),
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS lesson_assets (
      lesson_asset_id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER NOT NULL,
      asset_type TEXT NOT NULL,
      asset_name TEXT NOT NULL,
      asset_path TEXT NOT NULL,
      asset_description TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS student_lesson_progress (
      student_lesson_progress_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'blocked')),
      progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
      started_at TEXT,
      completed_at TEXT,
      last_opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (user_id, lesson_id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS code_last_drafts (
      code_last_draft_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      editor_mode TEXT NOT NULL CHECK (editor_mode IN ('single_file', 'split_web')),
      integrated_code TEXT,
      html_code TEXT,
      css_code TEXT,
      js_code TEXT,
      saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (user_id, lesson_id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS logs_learning (
      learning_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      class_id INTEGER,
      lesson_id INTEGER,
      action_type TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (class_id) REFERENCES classes(class_id),
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS logs_operation (
      operation_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      target_user_id INTEGER,
      target_class_id INTEGER,
      operation_type TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (actor_user_id) REFERENCES users(id),
      FOREIGN KEY (target_user_id) REFERENCES users(id),
      FOREIGN KEY (target_class_id) REFERENCES classes(class_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS logs_code (
      code_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      source_event TEXT NOT NULL,
      editor_mode TEXT NOT NULL CHECK (editor_mode IN ('single_file', 'split_web')),
      integrated_code TEXT,
      html_code TEXT,
      css_code TEXT,
      js_code TEXT,
      code_hash TEXT NOT NULL,
      linked_learning_log_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id),
      FOREIGN KEY (linked_learning_log_id) REFERENCES logs_learning(learning_log_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS logs_AI_interaction (
      ai_interaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      class_id INTEGER,
      lesson_id INTEGER,
      request_log_id INTEGER,
      response_log_id INTEGER,
      provider TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      request_text TEXT NOT NULL DEFAULT '',
      response_text TEXT NOT NULL DEFAULT '',
      request_tokens INTEGER,
      response_tokens INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (class_id) REFERENCES classes(class_id),
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id),
      FOREIGN KEY (request_log_id) REFERENCES logs_learning(learning_log_id),
      FOREIGN KEY (response_log_id) REFERENCES logs_learning(learning_log_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await migrateClassColumns();
  await migrateStudentLessonProgressTable();
  await migrateLogTableNames();
  await run("DROP TABLE IF EXISTS lesson_sections");
  await migrateInvitationCodes();
  await migrateUserColumns();
  await migrateUserRoleConstraint();
  await migrateClassMemberRoleConstraint();
  await createIndexes();
  await ensureLessonActivities();
}

async function migrateClassColumns() {
  const classColumns = await all("PRAGMA table_info(classes)");
  const classColumnNames = new Set(classColumns.map((column) => column.name));

  if (!classColumnNames.has("class_code")) {
    await run("ALTER TABLE classes ADD COLUMN class_code TEXT");
  }

  if (!classColumnNames.has("is_deleted")) {
    await run("ALTER TABLE classes ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0");
  }

  if (!classColumnNames.has("deleted_at")) {
    await run("ALTER TABLE classes ADD COLUMN deleted_at TEXT");
  }

  const classesWithoutCodes = await all(
    "SELECT class_id FROM classes WHERE class_code IS NULL OR class_code = ''"
  );

  for (const classRow of classesWithoutCodes) {
    await assignUniqueClassCode(classRow.class_id);
  }
}

async function createIndexes() {
  await run("CREATE INDEX IF NOT EXISTS idx_classes_teacher ON classes (teacher_user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_class_members_class ON class_members (class_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_class_members_user ON class_members (user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_lesson_content_lesson ON lesson_content (lesson_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_lesson_content_type ON lesson_content (lesson_id, content_type)");
  await run("CREATE INDEX IF NOT EXISTS idx_lesson_assets_lesson ON lesson_assets (lesson_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_student_lesson_progress_user ON student_lesson_progress (user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_student_lesson_progress_lesson ON student_lesson_progress (lesson_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_code_last_drafts_user ON code_last_drafts (user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_code_last_drafts_lesson ON code_last_drafts (lesson_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_learning_user ON logs_learning (user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_learning_class ON logs_learning (class_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_learning_lesson ON logs_learning (lesson_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_learning_action_type ON logs_learning (action_type)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_learning_created_at ON logs_learning (created_at)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_operation_actor ON logs_operation (actor_user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_operation_target_user ON logs_operation (target_user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_operation_target_class ON logs_operation (target_class_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_operation_type ON logs_operation (operation_type)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_operation_created_at ON logs_operation (created_at)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_code_user ON logs_code (user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_code_lesson ON logs_code (lesson_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_code_source_event ON logs_code (source_event)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_code_code_hash ON logs_code (code_hash)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_code_learning_log ON logs_code (linked_learning_log_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_code_created_at ON logs_code (created_at)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_ai_interaction_user ON logs_AI_interaction (user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_ai_interaction_class ON logs_AI_interaction (class_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_ai_interaction_lesson ON logs_AI_interaction (lesson_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_ai_interaction_request_log ON logs_AI_interaction (request_log_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_ai_interaction_response_log ON logs_AI_interaction (response_log_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_logs_ai_interaction_created_at ON logs_AI_interaction (created_at)");
  await run("CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)");
  await run("CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at)");
  await run("CREATE UNIQUE INDEX IF NOT EXISTS idx_classes_class_code ON classes (class_code)");

  await run("DROP INDEX IF EXISTS idx_learning_logs_user");
  await run("DROP INDEX IF EXISTS idx_learning_logs_class");
  await run("DROP INDEX IF EXISTS idx_learning_logs_lesson");
  await run("DROP INDEX IF EXISTS idx_learning_logs_action_type");
  await run("DROP INDEX IF EXISTS idx_learning_logs_created_at");
  await run("DROP INDEX IF EXISTS idx_operation_logs_actor");
  await run("DROP INDEX IF EXISTS idx_operation_logs_target_user");
  await run("DROP INDEX IF EXISTS idx_operation_logs_target_class");
  await run("DROP INDEX IF EXISTS idx_operation_logs_type");
  await run("DROP INDEX IF EXISTS idx_operation_logs_created_at");
  await run("DROP INDEX IF EXISTS idx_code_snapshots_user");
  await run("DROP INDEX IF EXISTS idx_code_snapshots_lesson");
  await run("DROP INDEX IF EXISTS idx_code_snapshots_source_event");
  await run("DROP INDEX IF EXISTS idx_code_snapshots_code_hash");
  await run("DROP INDEX IF EXISTS idx_code_snapshots_learning_log");
  await run("DROP INDEX IF EXISTS idx_code_snapshots_created_at");
}

async function migrateLogTableNames() {
  const learningLogsTable = await get(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table' AND name = 'learning_logs'
  `);
  const logsLearningTable = await get(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table' AND name = 'logs_learning'
  `);

  if (learningLogsTable && !logsLearningTable) {
    await exec(`
      BEGIN TRANSACTION;
      ALTER TABLE learning_logs RENAME TO logs_learning;
      COMMIT;
    `);
  }

  const operationLogsTable = await get(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table' AND name = 'operation_logs'
  `);
  const logsOperationTable = await get(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table' AND name = 'logs_operation'
  `);

  if (operationLogsTable && !logsOperationTable) {
    await exec(`
      BEGIN TRANSACTION;
      ALTER TABLE operation_logs RENAME TO logs_operation;
      COMMIT;
    `);
  }

  const codeSnapshotsTable = await get(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table' AND name = 'code_snapshots'
  `);
  const logsCodeTable = await get(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table' AND name = 'logs_code'
  `);

  if (codeSnapshotsTable) {
    await exec(`
      BEGIN TRANSACTION;

      CREATE TABLE IF NOT EXISTS logs_code_migrated (
        code_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        lesson_id INTEGER NOT NULL,
        source_event TEXT NOT NULL,
        editor_mode TEXT NOT NULL CHECK (editor_mode IN ('single_file', 'split_web')),
        integrated_code TEXT,
        html_code TEXT,
        css_code TEXT,
        js_code TEXT,
        code_hash TEXT NOT NULL,
        linked_learning_log_id INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id),
        FOREIGN KEY (linked_learning_log_id) REFERENCES logs_learning(learning_log_id)
      );

      INSERT OR IGNORE INTO logs_code_migrated (
        code_log_id,
        user_id,
        lesson_id,
        source_event,
        editor_mode,
        integrated_code,
        html_code,
        css_code,
        js_code,
        code_hash,
        linked_learning_log_id,
        created_at
      )
      SELECT
        snapshot_id,
        user_id,
        lesson_id,
        source_event,
        editor_mode,
        integrated_code,
        html_code,
        css_code,
        js_code,
        code_hash,
        linked_learning_log_id,
        created_at
      FROM code_snapshots;

      DROP TABLE code_snapshots;

      DROP TABLE IF EXISTS logs_code;
      ALTER TABLE logs_code_migrated RENAME TO logs_code;

      COMMIT;
    `);
  } else if (logsCodeTable) {
    const logsCodeSql = await get(`
      SELECT sql
      FROM sqlite_master
      WHERE type = 'table' AND name = 'logs_code'
    `);

    if (logsCodeSql?.sql?.includes("snapshot_id")) {
      await exec(`
        BEGIN TRANSACTION;

        CREATE TABLE logs_code_migrated (
          code_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          lesson_id INTEGER NOT NULL,
          source_event TEXT NOT NULL,
          editor_mode TEXT NOT NULL CHECK (editor_mode IN ('single_file', 'split_web')),
          integrated_code TEXT,
          html_code TEXT,
          css_code TEXT,
          js_code TEXT,
          code_hash TEXT NOT NULL,
          linked_learning_log_id INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id),
          FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id),
          FOREIGN KEY (linked_learning_log_id) REFERENCES logs_learning(learning_log_id)
        );

        INSERT OR IGNORE INTO logs_code_migrated (
          code_log_id,
          user_id,
          lesson_id,
          source_event,
          editor_mode,
          integrated_code,
          html_code,
          css_code,
          js_code,
          code_hash,
          linked_learning_log_id,
          created_at
        )
        SELECT
          snapshot_id,
          user_id,
          lesson_id,
          source_event,
          editor_mode,
          integrated_code,
          html_code,
          css_code,
          js_code,
          code_hash,
          linked_learning_log_id,
          created_at
        FROM logs_code;

        DROP TABLE logs_code;
        ALTER TABLE logs_code_migrated RENAME TO logs_code;

        COMMIT;
      `);
    }
  }
}

async function migrateStudentLessonProgressTable() {
  const progressTable = await get(`
    SELECT sql
    FROM sqlite_master
    WHERE type = 'table' AND name = 'student_lesson_progress'
  `);

  if (!progressTable?.sql.includes("current_section_id")) {
    return;
  }

  await exec(`
    BEGIN TRANSACTION;

    CREATE TABLE student_lesson_progress_without_sections (
      student_lesson_progress_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'blocked')),
      progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
      started_at TEXT,
      completed_at TEXT,
      last_opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (user_id, lesson_id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
    );

    INSERT INTO student_lesson_progress_without_sections (
      student_lesson_progress_id,
      user_id,
      lesson_id,
      status,
      progress_percent,
      started_at,
      completed_at,
      last_opened_at
    )
    SELECT
      student_lesson_progress_id,
      user_id,
      lesson_id,
      status,
      progress_percent,
      started_at,
      completed_at,
      last_opened_at
    FROM student_lesson_progress;

    DROP TABLE student_lesson_progress;
    ALTER TABLE student_lesson_progress_without_sections RENAME TO student_lesson_progress;

    COMMIT;
  `);
}

async function migrateInvitationCodes() {
  const invitationCodesTable = await get(`
    SELECT sql
    FROM sqlite_master
    WHERE type = 'table' AND name = 'invitation_codes'
  `);
  const invitationCodeColumns = await all("PRAGMA table_info(invitation_codes)");
  const invitationCodeColumnNames = new Set(
    invitationCodeColumns.map((column) => column.name)
  );
  const hasRoleCategoryColumn = invitationCodeColumnNames.has("role_category");

  if (
    !invitationCodesTable.sql.includes("length(invitation_code) <= 20") ||
    invitationCodesTable.sql.includes("class_id") ||
    !invitationCodesTable.sql.includes("role_category")
  ) {
    const invalidInvitationCode = await get(`
      SELECT invitation_code
      FROM invitation_codes
      WHERE length(invitation_code) > 20
      LIMIT 1
    `);

    if (invalidInvitationCode) {
      throw new Error(
        "Existing invitation codes longer than 20 characters must be updated before migration."
      );
    }

    await exec(`
      BEGIN TRANSACTION;

      CREATE TABLE invitation_codes_with_length_limit (
        invitation_code_id INTEGER PRIMARY KEY AUTOINCREMENT,
        invitation_code TEXT NOT NULL UNIQUE CHECK (length(invitation_code) <= 20),
        role_category TEXT NOT NULL DEFAULT 'student' CHECK (role_category IN ('student', 'teacher')),
        school TEXT NOT NULL,
        province TEXT NOT NULL,
        inviter TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      INSERT INTO invitation_codes_with_length_limit (
        invitation_code_id,
        invitation_code,
        role_category,
        school,
        province,
        inviter,
        created_at
      )
      SELECT
        codes.invitation_code_id,
        codes.invitation_code,
        CASE
          WHEN ${hasRoleCategoryColumn ? "codes.role_category" : "NULL"} IN ('student', 'teacher') THEN ${hasRoleCategoryColumn ? "codes.role_category" : "NULL"}
          WHEN usage.role_count = 1 AND usage.account_role IN ('student', 'teacher') THEN usage.account_role
          ELSE 'student'
        END,
        codes.school,
        codes.province,
        codes.inviter,
        codes.created_at
      FROM invitation_codes AS codes
      LEFT JOIN (
        SELECT
          invitation_code,
          MIN(role) AS account_role,
          COUNT(DISTINCT role) AS role_count
        FROM users
        WHERE role IN ('student', 'teacher')
        GROUP BY invitation_code
      ) AS usage
        ON usage.invitation_code = codes.invitation_code;

      DROP TABLE invitation_codes;
      ALTER TABLE invitation_codes_with_length_limit RENAME TO invitation_codes;

      COMMIT;
    `);
  }
}

async function migrateUserColumns() {
  const usersTable = await get(`
    SELECT sql
    FROM sqlite_master
    WHERE type = 'table' AND name = 'users'
  `);

  if (!usersTable.sql.includes("'admin'")) {
    await exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN TRANSACTION;

      CREATE TABLE users_with_admin_role (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        school_name TEXT NOT NULL,
        province TEXT NOT NULL,
        real_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
        invitation_code TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expired_at TEXT NOT NULL DEFAULT (datetime('now', '+1 year')),
        is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1))
      );

      INSERT INTO users_with_admin_role (
        id,
        username,
        password_hash,
        school_name,
        province,
        real_name,
        role,
        invitation_code,
        created_at,
        expired_at,
        is_active
      )
      SELECT
        id,
        username,
        password_hash,
        school_name,
        province,
        real_name,
        CASE WHEN role IN ('student', 'teacher', 'admin') THEN role ELSE 'student' END,
        invitation_code,
        created_at,
        datetime(created_at, '+1 year'),
        1
      FROM users;

      DROP TABLE users;
      ALTER TABLE users_with_admin_role RENAME TO users;

      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }

  const userColumns = await all("PRAGMA table_info(users)");
  const userColumnNames = new Set(userColumns.map((column) => column.name));

  if (!userColumnNames.has("expired_at")) {
    await run("ALTER TABLE users ADD COLUMN expired_at TEXT");
    await run(`
      UPDATE users
      SET expired_at = datetime(created_at, '+1 year')
      WHERE expired_at IS NULL
    `);
  }

  if (!userColumnNames.has("is_active")) {
    await run("ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 0");
    await run("UPDATE users SET is_active = 1");
  }
}

async function migrateUserRoleConstraint() {
  const usersTable = await get(`
    SELECT sql
    FROM sqlite_master
    WHERE type = 'table' AND name = 'users'
  `);

  if (!usersTable.sql.includes("'parent'")) {
    return;
  }

  await exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN TRANSACTION;

    CREATE TABLE users_without_parent_role (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      school_name TEXT NOT NULL,
      province TEXT NOT NULL,
      real_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
      invitation_code TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expired_at TEXT NOT NULL DEFAULT (datetime('now', '+1 year')),
      is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1))
    );

    INSERT INTO users_without_parent_role (
      id,
      username,
      password_hash,
      school_name,
      province,
      real_name,
      role,
      invitation_code,
      created_at,
      expired_at,
      is_active
    )
    SELECT
      id,
      username,
      password_hash,
      school_name,
      province,
      real_name,
      CASE WHEN role IN ('student', 'teacher', 'admin') THEN role ELSE 'student' END,
      invitation_code,
      created_at,
      expired_at,
      is_active
    FROM users;

    DROP TABLE users;
    ALTER TABLE users_without_parent_role RENAME TO users;

    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

async function migrateClassMemberRoleConstraint() {
  const classMembersTable = await get(`
    SELECT sql
    FROM sqlite_master
    WHERE type = 'table' AND name = 'class_members'
  `);

  if (!classMembersTable.sql.includes("'assistant'")) {
    return;
  }

  await exec(`
    BEGIN TRANSACTION;

    CREATE TABLE class_members_without_assistant_role (
      class_member_id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      class_role TEXT NOT NULL CHECK (class_role IN ('teacher', 'student')),
      joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      UNIQUE (class_id, user_id),
      FOREIGN KEY (class_id) REFERENCES classes(class_id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    INSERT INTO class_members_without_assistant_role (
      class_member_id,
      class_id,
      user_id,
      class_role,
      joined_at,
      is_active
    )
    SELECT
      class_member_id,
      class_id,
      user_id,
      CASE WHEN class_role = 'assistant' THEN 'teacher' ELSE class_role END,
      joined_at,
      is_active
    FROM class_members;

    DROP TABLE class_members;
    ALTER TABLE class_members_without_assistant_role RENAME TO class_members;

    COMMIT;
  `);
}

function starterPartsForLesson(lesson) {
  const title = lesson.lesson_title || `Level ${lesson.lesson_order}`;

  return {
    starter_code: `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <style>
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: "Microsoft YaHei", Arial, sans-serif;
  background: #102f32;
  color: #fff3bd;
}

.app {
  width: min(720px, calc(100% - 32px));
  padding: 24px;
  border: 4px solid #071212;
  background: #16484b;
  box-shadow: 8px 8px 0 #071212;
}

button {
  padding: 10px 16px;
  border: 3px solid #071212;
  background: #27b7b7;
  color: #fff3bd;
  font-weight: 700;
  cursor: pointer;
}
    </style>
  </head>
  <body>
    <main class="app">
      <h1>${title}</h1>
      <p>把这里改成你的作品。点击运行后，会在新窗口打开。</p>
      <button id="actionButton">点我</button>
      <p id="result"></p>
    </main>

    <script>
const button = document.querySelector("#actionButton");
const result = document.querySelector("#result");

button.addEventListener("click", () => {
  result.textContent = "JavaScript 已经让页面动起来了。";
});
    </script>
  </body>
</html>`,
    starter_html: `<main class="app">
  <h1>${title}</h1>
  <p>把这里改成你的作品。点击运行后，会在新窗口打开。</p>
  <button id="actionButton">点我</button>
  <p id="result"></p>
</main>`,
    starter_css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: "Microsoft YaHei", Arial, sans-serif;
  background: #102f32;
  color: #fff3bd;
}

.app {
  width: min(720px, calc(100% - 32px));
  padding: 24px;
  border: 4px solid #071212;
  background: #16484b;
  box-shadow: 8px 8px 0 #071212;
}

button {
  padding: 10px 16px;
  border: 3px solid #071212;
  background: #27b7b7;
  color: #fff3bd;
  font-weight: 700;
  cursor: pointer;
}`,
    starter_js: `const button = document.querySelector("#actionButton");
const result = document.querySelector("#result");

button.addEventListener("click", () => {
  result.textContent = "JavaScript 已经让页面动起来了。";
});`
  };
}

async function ensureLessonActivities() {
  const lessons = await all(`
    SELECT lesson_id, lesson_order, lesson_title
    FROM lessons
    ORDER BY lesson_order
  `);

  for (const lesson of lessons) {
    const isCodeEditor = lesson.lesson_order > 6;
    const isSplitWeb = lesson.lesson_order > 12;
    const starterParts = starterPartsForLesson(lesson);
    const config = isCodeEditor
      ? {
          activity_type: "code_editor",
          editor_mode: isSplitWeb ? "split_web" : "single_file",
          language: isSplitWeb ? "web" : "html",
          run_mode: "new_window",
          title: isSplitWeb ? "网页代码实验" : "HTML 整合实验",
          instructions: isSplitWeb
            ? "分别编辑 HTML、CSS 和 JS，点击运行后在新窗口查看结果。"
            : "编辑完整 HTML 文件，点击运行后在新窗口查看结果。",
          ...starterParts
        }
      : {
          activity_type: "preview_card",
          run_mode: "none",
          title: "实验效果",
          instructions: "当前关卡使用预览卡片展示实验效果。"
        };

    await run(
      `
        INSERT INTO lesson_content (
          lesson_id,
          content_type,
          sort_order,
          content_title,
          content_body,
          config_json
        )
        VALUES (?, 'activity', 0, ?, NULL, ?)
        ON CONFLICT(lesson_id, content_type, sort_order) DO UPDATE SET
          content_title = excluded.content_title,
          config_json = excluded.config_json,
          updated_at = CURRENT_TIMESTAMP
      `,
      [
        lesson.lesson_id,
        config.title,
        JSON.stringify(config)
      ]
    );
  }
}
module.exports = {
  initializeDatabase
};
