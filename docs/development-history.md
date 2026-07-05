# Development History

## June 14, 2026

chore: consolidate docs, close current i18n pass, and tighten role cleanup

- merge the living project context into the root `README.md` and remove `docs/context.md`
- refresh `README.md` with current scope for lessons, drafts, AI chat, logging, i18n, local CodeMirror, and remaining priorities
- update `package.json` `build-vendor` path from the old `frontend/vendor` location to `frontend/third-party`
- prune `docs/to-do.md` so completed i18n foundation work is removed and only future music, lesson, admin, community, and export work remains
- condense `docs/test_Yuanzhe.md` into a June 14 unresolved-only checklist
- move admin class-member detail, deleted-class planning, invitation-code deletion, and teacher remove-student support into the main to-do list
- remove the unneeded `parent` account role from schema definitions and migration paths
- remove the unneeded class `assistant` role from schema definitions, admin assignment UI, backend validation, and API docs
- add migrations that convert old `parent` user rows to `student` and old class `assistant` member rows to `teacher`
- keep invitation-code expiry, admin password reset, and registration school/province auto-fill out of the current plan by product decision
- verify role-cleanup code with syntax checks and validate the database migration against a temporary copy of `app.db`

## June 13, 2026

feat: add backend permissions, AI chat, draft saving, and admin refinements

- add backend-only permission helpers with named capabilities for admin, teacher, and student routes
- convert admin, teacher class, student class, lesson progress, code draft, and AI routes to permission-based guards
- harden class member assignment so class roles must match valid account roles
- add DeepSeek-backed AI chat through the right-side lesson assistant panel
- render AI assistant Markdown responses in the chat panel
- add per-user manual code draft saving for all roles with UTC storage and local-time frontend display
- add local-time formatting helpers and normalize admin expiration-time updates to UTC
- polish admin table controls with aligned status/action buttons and separated Actions columns
- make invitation-code rows editable from the admin panel with backend update support

feat: complete logging foundation, tighten frontend structure, and start i18n

- bind invitation codes to target roles and return mismatch feedback during registration
- implement the four-table logging system with `logs_learning`, `logs_operation`, `logs_code`, and `logs_AI_interaction`
- log learner events for lesson open, class join/leave, lesson completion, draft save, code run, execution error, and AI send/receive
- log operation events for auth flows, admin management actions, teacher class actions, and teacher batch student creation
- capture one full code snapshot per code run and one full transcript row per successful AI chat round
- rename log tables and code references to the final `logs_*` naming scheme and remove obsolete intermediate log tables
- rewrite `docs/logging-spec.md` into the finalized four-family spec with write paths, storage rules, and helper contracts
- tighten backend route files without splitting them, including additional cleanup in `admin.js` and `teacher-classes.js`
- tighten frontend `admin.js` and `teacher-classes.js`, then split the lesson screen logic into `lesson.js`, `lesson-editor.js`, `lesson-chat.js`, and `lesson-ui.js`
- merge `frontend/js/page-loader.js` into `frontend/js/main.js`
- move more page shell structure into frontend page partials for lesson, teacher, and admin flows
- add a frontend i18n foundation with `frontend/js/i18n.js`, locale persistence, and `zh-CN`, `en`, and `zh-TW` dictionaries
- migrate current quest-map, admin, teacher, lesson, settings, and student class entry points onto the new i18n path
- fix student-role language switching gaps by translating the student classes page, settings popup labels, and locale-change rerender behavior

## June 12, 2026

feat: complete batch registration flows and align naming/docs

- add admin batch account creation with xlsx template download, preview, validation, expiry check, and confirm flow
- add teacher batch student creation with xlsx template download, preview, validation, expiry check, and pending-approval account creation
- add shared backend batch workbook parsing and summary helpers
- add admin and teacher frontend batch-upload interfaces and result summaries
- rename the student map screen contract from `editor` to `questMap`
- rename `frontend/pages/editor.html` to `frontend/pages/quest-map.html`
- rename `#editor-screen` to `#quest-map-screen` and update screen-navigation callers
- rename `frontend/vendor` to `frontend/third-party` and update CodeMirror loading paths
- remove outdated `docs/mass-register.md` and refresh `docs/context.md` and `docs/to-do.md` to match the implemented state

## June 9, 2026

feat: mark 1.0.0 milestone with unified pixel frontend and lesson content

- set the project version baseline to `1.0.0`
- merge the copied pixel-style frontend into the active `frontend` folder
- split the frontend into page partials, feature CSS files, and direct `frontend/js` modules
- implement pixel-style login, registration, password change, student map, lesson, class, teacher, and admin screens
- move lesson content out of the active frontend and serve the initial 24 lessons from SQLite
- use `lessons` for lesson metadata and `lesson_content` for typed lesson blocks
- remove the obsolete `lesson_sections` table
- implement sequential student lesson unlocking, with only level 1 open initially
- keep teacher and admin roles able to open all levels for review
- fix mojibake regressions in active frontend/backend text after the frontend merge

## June 5, 2026

feat: complete account and class management milestone

- add server-side sessions with HTTP-only cookies for admin, teacher, and student login
- add reusable role-based backend authorization checks
- protect admin APIs, teacher class APIs, and student class APIs by logged-in role
- add admin page for user, invitation code, class, member assignment, and student movement management
- add account and class admin APIs for create, view, update, activate, deactivate, assign, and move actions
- split backend database logic into focused modules for connection, schema, users, sessions, invitation codes, classes, and passwords
- reorder API documentation and clarify unified success and error response formats
- update project workflow diagram into an interactive canvas with zoom, draggable cards, auto-following lines, editable line anchors, reset layout, and export HTML
- document current account and class workflow while keeping lesson, AI, and log systems marked for later development

## June 4, 2026

feat: add class management and lesson database prototype

- add lesson, lesson section, lesson asset, and student lesson progress tables
- add class and class member tables with teacher, student, and assistant roles
- add unique class codes stored on the classes table
- add teacher class creation, archive, restore, soft-delete, and overview APIs
- add student class list, join, and leave APIs
- add teacher class management page with student progress overview
- add student class page for viewing, joining, and leaving classes
- modularize frontend CSS and JavaScript files by feature area
- seed dummy student and teacher accounts for testing
- document student and teacher class APIs
- update account-system to-do progress

## June 1, 2026

feat: add initial account authentication and activation system

- add login and public account registration pages
- add CLI-only admin account creation
- add SQLite user accounts with password hashing, expiry, and active status
- add invitation code storage, validation, and 20-character length limit
- add CLI commands for invitation code creation and inactive-user approval
- isolate API routes from Express server startup
- reorganize backend database and scripts folders
- remove unused dataset folder
- document API responses, error handling, and account-system roadmap

## May 29, 2026

chore: initialize project workspace

- create the initial `AILearningCommander` project folder
- establish the local development workspace that later became the main project source of truth
- prepare the project for the first backend, frontend, and documentation scaffolding work
