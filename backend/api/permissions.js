const ROLE_PERMISSIONS = {
  admin: new Set([
    "admin.access",
    "users.manage",
    "users.batchCreate",
    "invitationCodes.manage",
    "classes.manage.all",
    "drafts.save",
    "ai.chat"
  ]),
  teacher: new Set([
    "classes.manage.own",
    "students.batchCreate.own",
    "drafts.save",
    "ai.chat"
  ]),
  student: new Set([
    "classes.join",
    "lessons.progress.own",
    "lessons.complete.own",
    "drafts.save",
    "ai.chat"
  ])
};

function hasPermission(user, permission) {
  if (!user || typeof permission !== "string") {
    return false;
  }

  return Boolean(ROLE_PERMISSIONS[user.role]?.has(permission));
}

function hasAnyPermission(user, permissions) {
  return permissions.some((permission) => hasPermission(user, permission));
}

module.exports = {
  ROLE_PERMISSIONS,
  hasAnyPermission,
  hasPermission
};
