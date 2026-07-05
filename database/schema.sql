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
);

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
);

CREATE TABLE IF NOT EXISTS invitation_codes (
  invitation_code_id INTEGER PRIMARY KEY AUTOINCREMENT,
  invitation_code TEXT NOT NULL UNIQUE CHECK (length(invitation_code) <= 20),
  school TEXT NOT NULL,
  province TEXT NOT NULL,
  inviter TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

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
);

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
);

CREATE TABLE IF NOT EXISTS lesson_sections (
  lesson_section_id INTEGER PRIMARY KEY AUTOINCREMENT,
  lesson_id INTEGER NOT NULL,
  section_type TEXT NOT NULL CHECK (section_type IN ('tutorial', 'experiment', 'quiz', 'reflection')),
  section_title TEXT NOT NULL,
  section_order INTEGER NOT NULL,
  section_content TEXT,
  starter_html TEXT,
  starter_css TEXT,
  starter_js TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (lesson_id, section_type),
  UNIQUE (lesson_id, section_order),
  FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
);

CREATE TABLE IF NOT EXISTS lesson_assets (
  lesson_asset_id INTEGER PRIMARY KEY AUTOINCREMENT,
  lesson_id INTEGER NOT NULL,
  asset_type TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  asset_path TEXT NOT NULL,
  asset_description TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id)
);

CREATE TABLE IF NOT EXISTS student_lesson_progress (
  student_lesson_progress_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  lesson_id INTEGER NOT NULL,
  current_section_id INTEGER,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'blocked')),
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  started_at TEXT,
  completed_at TEXT,
  last_opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, lesson_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (lesson_id) REFERENCES lessons(lesson_id),
  FOREIGN KEY (current_section_id) REFERENCES lesson_sections(lesson_section_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_classes_teacher ON classes (teacher_user_id);
CREATE INDEX IF NOT EXISTS idx_class_members_class ON class_members (class_id);
CREATE INDEX IF NOT EXISTS idx_class_members_user ON class_members (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_classes_class_code ON classes (class_code);
CREATE INDEX IF NOT EXISTS idx_lesson_sections_lesson ON lesson_sections (lesson_id);
CREATE INDEX IF NOT EXISTS idx_lesson_assets_lesson ON lesson_assets (lesson_id);
CREATE INDEX IF NOT EXISTS idx_student_lesson_progress_user ON student_lesson_progress (user_id);
CREATE INDEX IF NOT EXISTS idx_student_lesson_progress_lesson ON student_lesson_progress (lesson_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

-- Placeholder for future SQLite tables:
-- projects
-- ai_chat_logs
-- run_logs
-- error_logs
-- submissions
