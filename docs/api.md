# API Notes

## Unified Success Response Format

```json
{
  "success": true,
  "message": "ok",
  "data": {}
}
```

## Unified Error Response Format

```json
{
  "success": false,
  "message": "Human-readable error message.",
  "data": null
}
```

Current API errors use an HTTP status code together with the unified error
response body.

| HTTP Status | Meaning | Example Message |
| --- | --- | --- |
| `400` | Invalid or missing request fields | `Please complete all account fields.` |
| `401` | Authentication failed | `Incorrect username or password.` |
| `403` | Account cannot log in yet, or user does not have permission | `Your account is waiting for administrator approval.` |
| `409` | Requested value conflicts with existing data | `That username is already in use.` |
| `500` | Unexpected server error | `Unable to create account.` |

Example:

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json
```

```json
{
  "success": false,
  "message": "Incorrect username or password.",
  "data": null
}
```

## Frontend Error Handling

The frontend should check the HTTP status with `response.ok`, then read the JSON
body for the user-facing message.

```js
const response = await fetch("/api/login", requestOptions);
const result = await response.json();

if (!response.ok) {
  throw new ApiError(result.message, response.status);
}
```

This keeps the two responsibilities separate:

- HTTP status: machine-readable category such as `401` or `409`
- `message`: human-readable feedback displayed to the user

## Health Check

`GET /api/health`

```json
{
  "success": true,
  "message": "ok",
  "data": {
    "status": "running"
  }
}
```

## Account Registration

`POST /api/users`

```json
{
  "username": "student01",
  "password": "example-password",
  "school_name": "Example School",
  "province": "Example Province",
  "real_name": "Example Student",
  "role": "student",
  "invitation_code": "CLASS-001"
}
```

Supported public registration roles: `student` and `teacher`.

The server sets two account fields automatically:

- `expired_at`: one year after account creation
- `is_active`: `true` when the submitted invitation code exists, otherwise `false`

Users do not submit either field during registration. Accounts with
`is_active: false` require administrator approval before login.

Account invitation codes are created by an administrator and may contain at most
`20` characters. Registration checks for an exact, case-sensitive match.

Class codes are stored on the `classes` table, not in `invitation_codes`.
Students who register with a valid class code are activated and automatically
matched into that class.

## Authentication

`POST /api/login`

```json
{
  "username": "student01",
  "password": "example-password"
}
```

Inactive or expired accounts receive `403 Forbidden`.

Successful login creates a server-side session and sends an HTTP-only
browser-session `ai_coding_session` cookie. Closing and reopening the browser
requires a fresh login. Protected APIs use this cookie to identify the logged-in
user. The frontend also clears stale cookies on startup when the current browser
session has not logged in. Frontend requests should not submit `admin_user_id`,
`teacher_user_id`, or `student_user_id` for authorization.

`GET /api/me`

Returns the currently logged-in user from the session cookie.

`POST /api/logout`

Destroys the current session and clears the session cookie.

## Lessons

Planned endpoint:

`GET /api/lessons/:id`

Returns lesson teaching content for the reusable lesson template. The frontend
currently falls back to temporary local data until this endpoint is implemented.

Expected response shape:

```json
{
  "success": true,
  "message": "ok",
  "data": {
    "lesson": {
      "id": 1,
      "zone": "指挥官入营",
      "title": "1. 星火召集：把想法说清",
      "skill": "需求表达",
      "difficulty": 1,
      "xp": 115,
      "story": "剧情任务文本",
      "objective": "任务目标文本",
      "lesson": ["学习要点 1", "学习要点 2"],
      "caseText": "例子文本",
      "handsOn": ["流程 1", "流程 2"],
      "bridge": "通关提示文本",
      "lab": {
        "type": "prompt",
        "title": "AI 需求卡",
        "prompt": "请帮我做一个",
        "tip": "实验提示",
        "keywords": ["用户", "目标", "规则", "输入"]
      },
      "quiz": {
        "question": "测验题目",
        "options": ["A", "B", "C"],
        "answerIndex": 0
      },
      "reflection": "反思问题"
    }
  }
}
```

## Student Classes

These student endpoints require a logged-in student session. The backend uses
the session user id, so students can access only their own class memberships.

`GET /api/student/classes`

Returns active, non-deleted classes that the student is currently enrolled in.

```json
{
  "success": true,
  "message": "ok",
  "data": {
    "classes": []
  }
}
```

`POST /api/student/classes/join`

Joins an active class by its unique 6-character class code. Leaving and
rejoining a class reactivates the existing `class_members` record.

```json
{
  "class_code": "ABC123"
}
```

`PATCH /api/student/classes/:classId/leave`

Leaves a class by setting the student's `class_members.is_active` value to `0`.
The membership row remains in the database for history.

```json
{}
```

## Teacher Classes

These teacher endpoints require a logged-in teacher session. The backend uses
the session user id, so teachers can access only their own classes.

`GET /api/teacher/classes`

Returns active and archived classes managed by a teacher. The frontend separates
them using `is_active`.

```json
{
  "success": true,
  "message": "ok",
  "data": {
    "classes": []
  }
}
```

`POST /api/teacher/classes`

Creates a class, automatically links the teacher as a class member, and
automatically generates one unique 6-character uppercase letter/number class
code on the class record. One class can have only one class code.

```json
{
  "class_name": "Class A",
  "school": "Example School",
  "province": "Example Province"
}
```

`GET /api/teacher/classes/:classId/overview`

Returns class details, the class code, and students with progress summary
fields.

```json
{
  "success": true,
  "message": "ok",
  "data": {
    "class": {},
    "students": []
  }
}
```

`PATCH /api/teacher/classes/:classId/archive`

Archives a class by setting `is_active` to `0`. Archived classes are hidden from
the main class view but remain available from the archived classes view.

```json
{}
```

`PATCH /api/teacher/classes/:classId/restore`

Restores an archived class by setting `is_active` to `1`.

```json
{}
```

`DELETE /api/teacher/classes/:classId`

Soft-deletes an archived class by setting `is_deleted` to `1` and `deleted_at`
to the current time. The class record stays in the database, but it is hidden
from teacher class views. A class must be archived before it can be deleted.

## Admin Users

These admin endpoints require a logged-in admin session.

`GET /api/admin/users`

Lists active and pending accounts without password hashes.

`POST /api/admin/users`

Creates an account with any supported role, including `admin`.

```json
{
  "username": "teacher-new",
  "password": "example-password",
  "school_name": "Example School",
  "province": "Example Province",
  "real_name": "Example Teacher",
  "role": "teacher",
  "invitation_code": "ADMIN-CREATED",
  "expired_at": "",
  "is_active": true
}
```

`PATCH /api/admin/users/:userId`

Updates editable account fields and active state.

`PATCH /api/admin/users/:userId/active`

Approves or deactivates an account.

```json
{
  "is_active": true
}
```

## Admin Invitation Codes

These admin endpoints require a logged-in admin session.

`GET /api/admin/invitation-codes`

Lists account invitation codes.

`POST /api/admin/invitation-codes`

Creates an account invitation code. Invitation codes remain separate from class
codes.

```json
{
  "invitation_code": "SCHOOL2026",
  "school": "Example School",
  "province": "Example Province",
  "inviter": "Admin Name"
}
```

## Admin Classes

These admin endpoints require a logged-in admin session.

`GET /api/admin/classes`

Lists active and inactive non-deleted classes.

`POST /api/admin/classes`

Creates a class and generates its unique 6-character class code. The teacher id
is optional at creation time.

```json
{
  "class_name": "Class A",
  "school": "Example School",
  "province": "Example Province",
  "teacher_user_id": 2
}
```

`PATCH /api/admin/classes/:classId`

Updates editable class fields, teacher assignment, and active state.

`PATCH /api/admin/classes/:classId/active`

Activates or deactivates a class.

```json
{
  "is_active": false
}
```

`POST /api/admin/classes/:classId/members`

Assigns an active user to a class as `student` or `teacher`.
Assigning a teacher also updates `classes.teacher_user_id`.

```json
{
  "user_id": 2,
  "class_role": "teacher"
}
```

`POST /api/admin/classes/move-student`

Moves an active student from one class to another. The source class membership
is kept in the database but marked inactive, and the target class membership is
created or reactivated.

```json
{
  "user_id": 3,
  "from_class_id": 10,
  "to_class_id": 11
}
```

## Local Administration Commands

Create an invitation code:

```bash
npm run create-invitation-code -- CLASS-001 "Example School" "Example Province" "Admin Name"
```

Approve an inactive account:

```bash
npm run approve-user -- student01
```
