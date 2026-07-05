# Logging Spec

This document defines the logging architecture for AI Learning Commander.

The system is organized around four log families:

1. `logs_learning`
2. `logs_operation`
3. `logs_code`
4. `logs_AI_interaction`

These four families are intentionally separate because they serve different
purposes:

- `logs_learning` records lightweight learner-process events
- `logs_operation` records audit and management actions
- `logs_code` stores the full code body for each captured run
- `logs_AI_interaction` stores the full AI request/response content

The main design rule is simple:

- event tables stay small and query-friendly
- large content is stored in dedicated detail tables

That separation keeps analytics, auditing, code history, and AI transcript
storage clear and maintainable.

## Main Mechanism

The logging system has two ingestion paths.

### Backend-authoritative path

If the main user action already goes through a backend API, the backend writes
the log inside the same request.

This is the default path for:

- account and session events
- admin operations
- teacher management operations
- class join and leave
- lesson completion
- code save
- AI interaction events

The flow is:

1. the backend validates the request
2. the backend performs the business action
3. the backend appends the related log row before returning success

### Frontend event path

If an event exists first in the browser, the frontend sends a separate async
request to `POST /api/logs`.

This path is currently used for:

- `lesson_open`
- `code_run`
- `execution_error`

The flow is:

1. the event happens in the UI
2. the frontend immediately starts an async `POST /api/logs` request
3. the UI does not wait for the logging request to finish
4. the backend validates the action type and writes the corresponding row

This is an immediate fire-and-forget upload. It is triggered at the moment the
event occurs, not by a timer and not by batch flushing a few seconds later.

Some events create more than one row:

- `code_run` creates one `logs_learning` row and one linked `logs_code`
  row in the same backend request
- one successful AI chat round creates two `logs_learning` rows
  (`ai_message_sent` and `ai_message_received`) plus one linked
  `logs_AI_interaction` row

## Log Families

### `logs_learning`

`logs_learning` is the learner-process event stream.

It answers questions such as:

- which lesson did a learner open
- when did a learner complete a lesson
- when did a learner save code
- when did a learner run code
- when did a learner send or receive AI help

This table should remain lightweight. It stores event metadata, not full code
or full AI transcripts.

### `logs_operation`

`logs_operation` is the audit and management event stream.

It answers questions such as:

- who logged in or changed a password
- which admin changed a user, class, or invitation code
- which teacher created, archived, restored, or deleted a class
- which teacher batch-created student accounts

This table is for accountability, security review, and protected-state
tracking.

### `logs_code`

`logs_code` stores the exact code payload associated with a captured run.

It exists because full code history is valuable for later review, but the code
body is too large to live directly inside `logs_learning`.

Each snapshot links back to the learner event that triggered it through
`linked_learning_log_id`.

### `logs_AI_interaction`

`logs_AI_interaction` stores one full AI request/response round.

It exists because AI transcript content should be preserved in full, but should
not be embedded directly inside `logs_learning`.

Each record links back to the lightweight learning-log rows through
`request_log_id` and `response_log_id`.

## Table Summary

| Table | Purpose | Stored Content |
| --- | --- | --- |
| `logs_learning` | learner-process event stream | lightweight event metadata |
| `logs_operation` | audit and management event stream | protected-state and account-operation metadata |
| `logs_code` | full code history for code execution | exact code payload plus hash |
| `logs_AI_interaction` | full AI interaction history | full request/response text plus links to learning logs |

## Table Definitions

### `logs_learning`

Purpose:

- store append-only learner-process events

Current schema:

```sql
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
);
```

Typical events:

- `lesson_open`
- `class_join`
- `class_leave`
- `lesson_complete`
- `code_save`
- `code_run`
- `execution_error`
- `ai_message_sent`
- `ai_message_received`

Notes:

- this table stores small event metadata in `details_json`
- full executed code does not live here
- full AI message text does not live here

### `logs_operation`

Purpose:

- store append-only audit and management events

Current schema:

```sql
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
);
```

Typical operations:

- `user_register`
- `user_login`
- `user_logout`
- `password_change`
- `admin_user_create`
- `admin_user_update`
- `admin_user_active_change`
- `admin_invitation_create`
- `admin_invitation_update`
- `admin_class_create`
- `admin_class_update`
- `admin_class_active_change`
- `admin_class_member_assign`
- `admin_student_move`
- `teacher_class_create`
- `teacher_class_archive`
- `teacher_class_restore`
- `teacher_class_delete`
- `teacher_batch_students_create`

Notes:

- this table is for protected operations, not learner behavior tracking
- event details stay in `details_json` rather than spreading into many columns

### `logs_code`

Purpose:

- store the exact code payload for each captured run

Current schema:

```sql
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
);
```

Current usage:

- one `code_run` event creates one code-log row
- the backend computes `code_hash`
- the snapshot is linked to the corresponding `logs_learning` row

Notes:

- this table is the full code history layer
- it is intentionally separate from the lightweight event stream

### `logs_AI_interaction`

Purpose:

- store one full AI request/response round

Current schema:

```sql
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
);
```

Current usage:

- one successful AI chat round creates one full interaction row
- the backend stores provider and model metadata
- the full transcript row links back to the corresponding learning-log rows

Notes:

- request and response text live here, not in `logs_learning`
- the current implementation stores text-length counts in
  `request_tokens` and `response_tokens`

## Event Classification Rule

When adding a new log, use this rule:

1. if the event describes learner behavior, progress, practice, or help
   interaction, write it to `logs_learning`
2. if the event describes account, security, permission, administrative, or
   management activity, write it to `logs_operation`
3. if the event must preserve the exact executed code, also write a linked row
   to `logs_code`
4. if the event must preserve the full AI request and response text, also write
   a linked row to `logs_AI_interaction`

This means one product action can produce multiple records when it has both a
lightweight event layer and a full-content layer.

## Current Coverage

### `logs_learning`

Implemented events:

- `lesson_open`
- `class_join`
- `class_leave`
- `lesson_complete`
- `code_save`
- `code_run`
- `execution_error`
- `ai_message_sent`
- `ai_message_received`

### `logs_operation`

Implemented operations:

- `user_register`
- `user_login`
- `user_logout`
- `password_change`
- `admin_user_create`
- `admin_user_update`
- `admin_user_active_change`
- `admin_invitation_create`
- `admin_invitation_update`
- `admin_class_create`
- `admin_class_update`
- `admin_class_active_change`
- `admin_class_member_assign`
- `admin_student_move`
- `teacher_class_create`
- `teacher_class_archive`
- `teacher_class_restore`
- `teacher_class_delete`
- `teacher_batch_students_create`

### `logs_code`

Implemented capture:

- one full snapshot row per `code_run`

### `logs_AI_interaction`

Implemented capture:

- one full interaction row per successful AI chat round

## Implementation Mapping

### Learning events

| Event | Write Path | Mechanism | Status |
| --- | --- | --- | --- |
| `lesson_open` | `frontend/js/lesson.js` -> `POST /api/logs` | immediate client-side fire-and-forget upload at lesson open | done |
| `class_join` | `backend/api/student-classes.js` | backend inline write in the same request | done |
| `class_leave` | `backend/api/student-classes.js` | backend inline write in the same request | done |
| `lesson_complete` | `backend/api/lessons.js` | backend inline write in the same request | done |
| `code_save` | `backend/api/code-last-draft.js` | backend inline write in the same request | done |
| `code_run` | `frontend/js/lesson.js` -> `backend/api/logs.js` | immediate client-side fire-and-forget upload; backend writes both event row and linked snapshot row in the same request | done |
| `execution_error` | `frontend/js/lesson.js` -> `POST /api/logs` | immediate client-side fire-and-forget upload at error time | done |
| `ai_message_sent` | `backend/api/ai.js` | backend inline write before upstream AI call | done |
| `ai_message_received` | `backend/api/ai.js` | backend inline write after successful AI response | done |

### Operation events

| Operation | Write Path | Mechanism | Status |
| --- | --- | --- | --- |
| `user_register` | `backend/api/auth.js` | backend inline write in the same request | done |
| `user_login` | `backend/api/auth.js` | backend inline write in the same request | done |
| `user_logout` | `backend/api/auth.js` | backend inline write in the same request | done |
| `password_change` | `backend/api/auth.js` | backend inline write in the same request | done |
| `admin_user_create` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_user_update` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_user_active_change` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_invitation_create` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_invitation_update` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_class_create` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_class_update` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_class_active_change` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_class_member_assign` | `backend/api/admin.js` | backend inline write in the same request | done |
| `admin_student_move` | `backend/api/admin.js` | backend inline write in the same request | done |
| `teacher_class_create` | `backend/api/teacher-classes.js` | backend inline write in the same request | done |
| `teacher_class_archive` | `backend/api/teacher-classes.js` | backend inline write in the same request | done |
| `teacher_class_restore` | `backend/api/teacher-classes.js` | backend inline write in the same request | done |
| `teacher_class_delete` | `backend/api/teacher-classes.js` | backend inline write in the same request | done |
| `teacher_batch_students_create` | `backend/api/teacher-classes.js` | backend inline write in the same request | done |

### Full-content companions

| Table | Trigger | Mechanism | Status |
| --- | --- | --- | --- |
| `logs_code` | `code_run` | same `POST /api/logs` backend request writes a linked code-log row after the learning event row | done |
| `logs_AI_interaction` | successful AI chat round | same `/api/ai/chat` backend request writes a linked full interaction row after the request/response learning rows | done |

## Helper Contracts

### Learning log helper

```js
appendLearningLog({
  user_id,
  class_id = null,
  lesson_id = null,
  action_type,
  details = {}
})
```

Behavior:

- serializes `details`
- inserts one row into `logs_learning`
- returns the inserted `learning_log_id`

### Operation log helper

```js
appendOperationLog({
  actor_user_id = null,
  target_user_id = null,
  target_class_id = null,
  operation_type,
  details = {}
})
```

Behavior:

- serializes `details`
- inserts one row into `logs_operation`

### Code snapshot helper

```js
appendCodeLog({
  user_id,
  lesson_id,
  source_event,
  editor_mode,
  integrated_code = "",
  html_code = "",
  css_code = "",
  js_code = "",
  linked_learning_log_id = null
})
```

Behavior:

- stores the exact run payload
- computes `code_hash`
- inserts one row into `logs_code`

### AI interaction helper

```js
appendAiInteraction({
  user_id,
  class_id = null,
  lesson_id = null,
  request_log_id = null,
  response_log_id = null,
  provider = "",
  model = "",
  request_text = "",
  response_text = "",
  request_tokens = null,
  response_tokens = null
})
```

Behavior:

- stores one full AI interaction row
- links it to the related request/response rows in `logs_learning`

## Frontend Logging API

The client-originated logging route is:

```text
POST /api/logs
```

Current frontend-originated events:

- `lesson_open`
- `code_run`
- `execution_error`

Rules:

- authenticated users only
- backend infers `user_id` from the session
- frontend does not submit actor identity directly
- the UI does not wait for the request to complete

## Storage Rule

The storage rule is:

- keep lightweight learner metadata in `logs_learning`
- keep audit and management metadata in `logs_operation`
- keep full executed code in `logs_code`
- keep full AI text in `logs_AI_interaction`

Avoid storing large code or transcript content directly in the two event tables.
