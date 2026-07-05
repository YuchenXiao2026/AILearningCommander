# Current To-Do

This file tracks remaining work only. Completed account, class, admin, session,
pixel-style frontend, lesson database, lesson-unlock, and current i18n foundation
features have been removed from this list.

## 1. Lesson Content Planning

The current lesson storage uses:

- `lessons` for metadata
- `lesson_content` for typed flexible blocks

Next decisions:

- Check and standardize `lesson_content` naming rules, including
  `content_type`, `content_title`, JSON keys in `config_json`, and expected
  values such as `activity_type`.
- Keep `lesson_content` flexible or split common content into more normalized
  tables.
- Define which lesson content should be editable by admins/teachers later.
- Decide how labs, quizzes, and reflections should be rendered beyond the
  current template.

## 2. Lesson Lab Interactions

The current lesson page can load all lessons, but lab rendering is still basic.

Next work:

- Render different lab types, such as prompt, choice, sequence, model, and robot.
- Save lab attempts and results.
- Connect lesson completion to real lab/quiz success rules.

## 3. AI Assistant

Basic AI chat is now connected through the backend DeepSeek API route and the
lesson right-panel chat. The current implementation is only a working pass-through
assistant; it should become lesson-aware after the lesson content schema defines
prompt rules for each level.

Next work:

- Define per-level assistant prompts in lesson content, including role, task
  boundaries, hints, expected help style, and what not to reveal.
- Decide how code editor state, lab answers, quiz state, and reflection text are
  included in the assistant context for each lesson type.
- Add guardrails for student-facing answers, especially when a lesson should
  guide rather than directly solve.
- Add teacher/admin review controls if needed for research/export.

## 4. Music And Sound

Add lightweight sound design after the core UI flows are stable.

Initial work:

- Decide whether to use background music, short UI sound effects, or both.
- Connect the existing settings popup music-volume control to real audio.
- Add mute behavior and make sure audio never starts unexpectedly.
- Keep assets small and avoid making music required for learning flows.

## 5. Admin And Class Management

Polish remaining account/class operations after the current admin UI stabilizes.

Next work:

- Add an admin class-member detail view so admins can inspect students and
  teachers in a selected class.
- Decide how admin should view and manage deleted classes that still exist in
  the database.
- Add invitation-code deletion for codes that were created incorrectly or are
  no longer needed.
- Add teacher-side remove-student-from-class support.

## 6. Student Community And Showcase

Add social learning features after lesson submission and logging are stable.

Initial work:

- Add a gallery to showcase students' final products, with teacher/admin
  moderation before public display.
- Add per-level score rankings so students can compare submissions within a
  level or class.
- Add an asynchronous discussion board for help-seeking, where students can post
  questions, describe blockers, and receive replies later from peers or teachers.
- Decide what visibility rules apply across class, school, and global views.
- Connect gallery, ranking, and discussion events to learning logs where useful.

## 7. Exports And Research Data

Keep export work separate until the required format is known.

Possible exports:

- student progress
- class summaries
- learning logs
- AI interaction logs
- lesson completion records
