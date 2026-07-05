const { all, run } = require("./connection");
const ACCOUNT_INVITATION_ROLES = new Set(["student", "teacher"]);

function normalizeInvitationRole(roleCategory) {
  if (typeof roleCategory !== "string") {
    throw new Error("Please select a valid invitation code role.");
  }

  const normalizedRole = roleCategory.trim().toLowerCase();
  if (!ACCOUNT_INVITATION_ROLES.has(normalizedRole)) {
    throw new Error("Please select a valid invitation code role.");
  }

  return normalizedRole;
}

async function createInvitationCode(invitationCode) {
  if (invitationCode.invitation_code.length > 20) {
    throw new Error("Invitation code must be 20 characters or fewer.");
  }

  const roleCategory = normalizeInvitationRole(invitationCode.role_category);

  const result = await run(
    `
      INSERT INTO invitation_codes (
        invitation_code,
        role_category,
        school,
        province,
        inviter
      )
      VALUES (?, ?, ?, ?, ?)
    `,
    [
      invitationCode.invitation_code,
      roleCategory,
      invitationCode.school,
      invitationCode.province,
      invitationCode.inviter
    ]
  );

  return {
    invitation_code_id: result.id,
    ...invitationCode
  };
}

async function updateInvitationCode(invitationCodeId, invitationCode) {
  if (invitationCode.invitation_code.length > 20) {
    throw new Error("Invitation code must be 20 characters or fewer.");
  }

  const roleCategory = normalizeInvitationRole(invitationCode.role_category);

  const result = await run(
    `
      UPDATE invitation_codes
      SET invitation_code = ?,
          role_category = ?,
          school = ?,
          province = ?,
          inviter = ?
      WHERE invitation_code_id = ?
    `,
    [
      invitationCode.invitation_code,
      roleCategory,
      invitationCode.school,
      invitationCode.province,
      invitationCode.inviter,
      invitationCodeId
    ]
  );

  return result.changes > 0;
}

async function getAdminInvitationCodes() {
  return all(`
    SELECT
      invitation_code_id,
      invitation_code,
      role_category,
      school,
      province,
      inviter,
      created_at
    FROM invitation_codes
    ORDER BY created_at DESC
  `);
}

module.exports = {
  ACCOUNT_INVITATION_ROLES,
  createInvitationCode,
  getAdminInvitationCodes,
  normalizeInvitationRole,
  updateInvitationCode
};
