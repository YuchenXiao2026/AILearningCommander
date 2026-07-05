# Yuanzhe Test Notes - June 14, 2026

This document keeps only unresolved items from Yuanzhe's earlier June 8 and
June 10 testing notes. Completed full-system test details were compressed out
because the current codebase has already implemented or superseded them.

## Unresolved Items

| # | Area | Remaining item | Current note |
|---|------|----------------|--------------|
| 1 | Admin classes | Add admin class-member detail view. | Admin can list classes, but there is no admin endpoint/UI to view members of a selected class. |
| 2 | Admin classes | Decide how admin should handle deleted classes. | Deleted classes exist in the database, but admin currently cannot see them; keep this for later product planning. |
| 3 | Admin invitation codes | Add invitation-code delete action. | Invitation codes can be created/updated/listed, but not deleted from the admin UI/API. |
| 4 | Teacher classes | Add remove-student-from-class action. | Teacher can view students, archive/restore/delete classes, but cannot remove an individual student from a class. |

## Already Resolved Since Earlier Notes

- Invitation codes now have role categories for student/teacher accounts.
- Registration rejects role/code mismatches.
- Parent is removed from the registration role choices.
- Parent has been removed from the user role constraint and migration path.
- Class assistant has been removed from class-member role choices and validation.
- Class-member movement now differentiates records by `class_id`.
- Teacher-side class archive, restore, and soft-delete are implemented.
- Admin invitation-code values can be edited.
- Invitation-code expiry, admin reset-password, and registration auto-fill are not planned for now.
- The current UI i18n foundation is implemented well enough for this round.
