require("../config/env");

const {
  createInvitationCode,
  initializeDatabase
} = require("../database");

const [invitationCode, roleCategory, school, province, inviter] = process.argv.slice(2);

if (!invitationCode || !roleCategory || !school || !province || !inviter) {
  console.error(
    "Usage: npm run create-invitation-code -- <invitation_code> <student|teacher> <school> <province> <inviter>"
  );
  process.exitCode = 1;
} else {
  initializeDatabase()
    .then(() =>
      createInvitationCode({
        invitation_code: invitationCode,
        role_category: roleCategory,
        school,
        province,
        inviter
      })
    )
    .then((createdInvitationCode) => {
      console.log(
        `Invitation code created: ${createdInvitationCode.invitation_code}`
      );
    })
    .catch((error) => {
      if (error.code === "SQLITE_CONSTRAINT") {
        console.error("Unable to create invitation code: code already exists.");
        return;
      }

      console.error("Unable to create invitation code:", error.message);
      process.exitCode = 1;
    });
}

