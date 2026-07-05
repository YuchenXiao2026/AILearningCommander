# AI Learning Commander

AI Learning Commander is a web-based AI-assisted coding platform for K-12
students. The long-term goal is to help students learn HTML, CSS, JavaScript,
AI-assisted programming, computational thinking, and web game creation through
gamified lessons, in-browser coding, AI-guided feedback, and learning-process
logs.

The current `1.0.0` prototype includes account and class management, batch
registration, a pixel-style frontend shell, database-backed lesson content,
sequential student lesson unlocking, manual code draft saving, DeepSeek-backed
AI chat, frontend i18n foundations, and research-oriented logging.

## Tech Stack

- Frontend: vanilla HTML, CSS, and JavaScript
- Backend: Node.js and Express
- Database: SQLite
- Editor: locally bundled CodeMirror
- Batch upload: xlsx parsing
- No React, Vue, TypeScript, Vite, Webpack, or other app build tools yet

## Source Of Truth

The active development folder is:

```text
D:\Coding\AILearningCommander
```

Use one active project folder as the source of truth. Avoid manually copying
between two active Git clones during normal development.

## Setup

Install dependencies:

```bash
npm install
```

Create a local `.env` file. A typical local development configuration is:

```env
PORT=3000
DATABASE_PATH=./database/app.db
DEEPSEEK_API_KEY=your_deepseek_key
DEEPSEEK_API_BASE=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

Initialize the SQLite database:

```bash
npm run init-db
```

Start the server:

```bash
npm start
```

Then open:

```text
http://localhost:3000
```

## Useful Commands

Create an admin account:

```bash
npm run create-admin -- <username> <password> "<school>" "<province>" "<real name>"
```

Create an invitation code:

```bash
npm run create-invitation-code -- <code> "<school>" "<province>" "<inviter>"
```

Approve an inactive user:

```bash
npm run approve-user -- <username>
```

Seed dummy users for development testing:

```bash
npm run seed-dummy-users
```

## Current Implemented Scope

### Account System

- Public registration supports `student` and `teacher`.
- Admin accounts are created by CLI only, not through public registration.
- Users register with username, password, school name, province, real name,
  role, and invitation code.
- Passwords are hashed before storage.
- Accounts have `created_at`, `expired_at`, and `is_active`.
- `expired_at` defaults to one year after account creation.
- Valid account invitation codes activate accounts automatically.
- Invitation codes are role-bound to student or teacher accounts.
- Invalid or missing valid codes leave accounts pending for admin approval.
- Users can change their own password from the login page by entering username,
  old password, new password, and repeated new password.
- The login page includes login, registration, forgot password, and change
  password actions.
- The login password input includes a show/hide password button.

### Sessions And Access Control

- Login uses server-side sessions with an HTTP-only browser-session cookie.
- Refreshing the page restores login state through `GET /api/me`.
- Closing and reopening the browser requires a fresh login.
- The frontend keeps a `sessionStorage` marker and clears old persistent session
  cookies on startup when the marker is missing.
- Backend APIs use backend-only permission helpers with named capabilities.
- Admin APIs require admin permissions.
- Teacher APIs require teacher permissions and limit teachers to their own
  classes.
- Student class APIs require a student session and use the logged-in student id.

### Invitation Codes

- Account invitation codes are stored in `invitation_codes`.
- Invitation codes are separate from class codes.
- Invitation codes have a maximum length of 20 characters.
- Invitation codes target either student or teacher accounts.
- Admins can create, view, and update invitation codes.

### Class System

- Teachers can create multiple classes.
- Each class receives one unique 6-character class code.
- Class codes are stored in the `classes` table.
- Students can enroll in multiple classes using class codes.
- Teacher-student relationships are stored through `class_members`.
- Class member roles are `student` and `teacher`.
- Teachers can view their classes and class student progress summaries.
- Teachers can batch-create pending student accounts from an xlsx template.
- Teachers can archive, restore, and soft-delete archived classes.
- Admins can create, view, update, activate, and deactivate classes.
- Admins can assign teachers and students to classes.
- Admins can move students between classes.

### Admin Page

The admin page currently supports:

- listing active and pending accounts
- approving and deactivating accounts
- creating accounts
- batch-creating student and teacher accounts from an xlsx template
- editing account fields
- creating invitation codes
- listing and editing invitation codes
- creating and managing classes
- assigning class members
- moving students between classes
- pixel-style layout consistent with student and teacher class pages

### Lessons And Progress

- Lesson content is stored in SQLite, not hardcoded in the active frontend.
- The current 24 lessons are stored in SQLite and served through the backend
  lesson API.
- `lessons` stores lesson metadata.
- `lesson_content` stores flexible typed lesson blocks such as metadata, story,
  objective, lesson points, case text, hands-on steps, lab, quiz, reflection,
  activity, bridge text, and editor configuration.
- `lesson_sections` was removed because `lesson_content` replaced it.
- The lesson page is a reusable template loaded from
  `frontend/pages/lesson.html`.
- `GET /api/lessons/:levelId` returns teaching content for the template.
- Student progress is stored in `student_lesson_progress`.
- For students, only level 1 is unlocked initially.
- Completing a lesson writes progress through
  `POST /api/student/lessons/:levelId/complete` and unlocks the next sequential
  level.
- Unlocking is sequential: a later level does not unlock unless all previous
  levels are completed.
- Teachers and admins can open all levels for review.

### Lesson Editor And Drafts

- Some lesson levels render a preview-card activity.
- Some levels render an integrated HTML editor.
- Some levels render split HTML, CSS, and JavaScript editor tabs.
- CodeMirror is loaded locally from `frontend/third-party`.
- Running code opens a rendered HTML result window.
- All roles can manually save their current code draft.
- Saved draft timestamps are stored in UTC and displayed in local time in the
  frontend.

### AI Assistant

- Lesson pages include a right-side AI chat panel.
- Backend AI calls use DeepSeek-compatible configuration from `.env`.
- Markdown responses are rendered in the chat panel.
- The current assistant is a working pass-through implementation.
- Future lesson-aware prompt rules should be defined in lesson content.

### Logging

The logging foundation uses four log families:

- `logs_learning`: lightweight learner-process events
- `logs_operation`: audit and management actions
- `logs_code`: full code snapshots for captured code runs
- `logs_AI_interaction`: full AI request/response transcript rows

Current logs include auth flows, admin actions, teacher actions, class join and
leave, lesson open, lesson completion, draft save, code run, execution error,
and successful AI chat rounds.

See [docs/logging-spec.md](docs/logging-spec.md) for details.

### Frontend Layout

- `frontend/index.html` is the shell.
- Page partials live under `frontend/pages`.
- `frontend/js/main.js` loads page partials and initializes frontend modules.
- CSS is split by feature area, including `pixel-theme.css`, `auth.css`,
  `editor.css`, `lesson.css`, `student.css`, `teacher.css`, and `admin.css`.
- JS modules remain directly under `frontend/js`.
- The login/register, student class, teacher class, admin, quest map, and lesson
  screens use the pixel visual style.
- The right-side functionality explanation is shown on the login page.
- The student map uses a 24-level S-shaped quest map with locked, active, and
  completed level states.
- Frontend i18n is initialized with `zh-CN`, `en`, and `zh-TW` dictionaries.
- User language preference is stored per user locally.

## Database Tables

Important current tables:

- `users`: account identity, role, password hash, activation, expiry
- `sessions`: server-side login sessions
- `invitation_codes`: account activation codes
- `classes`: class records and class codes
- `class_members`: many-to-many relationship between users and classes
- `lessons`: lesson metadata
- `lesson_content`: typed lesson content blocks for the lesson template
- `lesson_assets`: optional lesson resources
- `student_lesson_progress`: lesson completion and unlock progress by student
- `code_last_drafts`: latest manually saved code draft per user/lesson
- `logs_learning`: learning-process event logs
- `logs_operation`: management and audit logs
- `logs_code`: full code snapshots linked to learning logs
- `logs_AI_interaction`: full AI interaction transcripts

The local SQLite database file is:

```text
database/app.db
```

It is local runtime data and should not be committed.

## Backend Structure

The Express app is split into:

- `backend/server.js`: loads environment variables, initializes database, starts server
- `backend/app.js`: creates the Express app for server startup and smoke tests
- `backend/api/`: route modules
- `backend/database/`: database access modules
- `backend/scripts/`: CLI/admin utility scripts

Database modules are split by responsibility:

- `connection.js`: SQLite connection and query helpers
- `schema.js`: table creation and migration setup
- `users.js`: account functions
- `sessions.js`: session functions
- `invitation-codes.js`: invitation code functions
- `classes.js`: class and membership functions
- `lessons.js`: lesson content and student lesson progress functions
- `code-drafts.js`: latest code draft persistence
- `logs.js`: learning, operation, code, and AI interaction logging helpers
- `passwords.js`: password hashing and verification
- `index.js`: aggregate database export entry

## Frontend Structure

Important frontend areas:

- login, registration, and password-change screens
- 24-level student quest map
- reusable lesson template screen
- code editor and draft-save logic
- AI chat panel
- admin management screen
- teacher class management screen
- student class enrollment screen
- batch account creation flows for admin and teacher pages
- API helper and session restore logic
- settings popup for theme, music volume, and language

The frontend uses `credentials: "same-origin"` so session cookies are included
with API requests.

The frontend should keep using plain HTML/CSS/JavaScript without a build step
until there is a clear reason to introduce a framework or bundler.

## API Response Format

Success response:

```json
{
  "success": true,
  "message": "ok",
  "data": {}
}
```

Error response:

```json
{
  "success": false,
  "message": "Human-readable error message.",
  "data": null
}
```

HTTP status codes are used alongside the response body.

Important endpoints include:

- `POST /api/users`: public student/teacher registration
- `POST /api/login`: login and create session
- `POST /api/logout`: destroy session
- `GET /api/me`: restore current session user
- `POST /api/change-password`: self-service password change
- `GET /api/lessons/:levelId`: load lesson content from SQLite
- `GET /api/student/lessons/progress`: load student lesson unlock progress
- `POST /api/student/lessons/:levelId/complete`: mark a student lesson complete
- `GET /api/code-drafts/:lessonId`: load the user's latest saved draft
- `PUT /api/code-drafts/:lessonId`: manually save the user's latest draft
- `POST /api/ai/chat`: send a lesson AI chat request
- `POST /api/logs`: append frontend-originated learning events

See [docs/api.md](docs/api.md) for fuller API notes.

## Documentation

- [docs/api.md](docs/api.md): API notes and response format
- [docs/to-do.md](docs/to-do.md): remaining work only
- [docs/development-history.md](docs/development-history.md): dated development milestones
- [docs/logging-spec.md](docs/logging-spec.md): finalized logging architecture
- [docs/project-workflow-diagram.html](docs/project-workflow-diagram.html): interactive workflow diagram
- [docs/database-structure.docx](docs/database-structure.docx): exported database structure document
- [docs/naming-rules.md](docs/naming-rules.md): naming conventions
- [docs/course-notes.md](docs/course-notes.md): course notes placeholder
- [docs/test_Yuanzhe.md](docs/test_Yuanzhe.md): condensed unresolved testing notes

## Workflow Diagram

The file:

```text
docs/project-workflow-diagram.html
```

contains an interactive workflow canvas for the account and class system.

It supports:

- zoom in and out
- draggable cards
- connector lines that follow cards
- manual connector edge anchors
- reset layout
- export HTML with current positions and connector anchors

## Naming Rules

- JavaScript functions: `camelCase`
- API fields, database fields, logs, exported data: `snake_case`
- Constants and error codes: `UPPER_SNAKE_CASE`
- File names: `kebab-case`

## Current Priority

The account system, class management, batch registration, frontend shell, lesson
content API, student lesson unlocking, manual draft saving, AI pass-through,
logging foundation, and current i18n foundation are implemented milestones.

Recommended next development areas:

1. Refine lesson database planning and standardize `lesson_content` naming.
2. Connect lesson labs to richer interactive exercise renderers.
3. Define per-level AI prompt rules in lesson content.
4. Add admin class-member detail view and remaining class-management polish.
5. Add real music/sound behavior behind the existing settings control.
6. Plan gallery, ranking, and asynchronous discussion features.
7. Plan teacher/admin research exports for logs, code, AI interactions, and
   lesson completion records.

## Important Constraints

- Keep the project simple and gradual.
- Do not introduce React, Vue, TypeScript, or build tools yet.
- Avoid large architecture jumps.
- Prefer focused modules and clear API contracts.
- Store database times in UTC; convert to local time in the frontend.
- Preserve local-only files such as `.env`, `node_modules`, and
  `database/app.db`.
