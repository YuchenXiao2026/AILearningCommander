require("../config/env");

const { createUser, initializeDatabase } = require("../database");

const [
  username,
  password,
  schoolName,
  province,
  realName,
  invitationCode = "INITIAL-ADMIN"
] = process.argv.slice(2);

if (!username || !password || !schoolName || !province || !realName) {
  console.error(
    "Usage: npm run create-admin -- <username> <password> <school_name> <province> <real_name> [invitation_code]"
  );
  process.exitCode = 1;
} else {
  initializeDatabase()
    .then(() =>
      createUser({
        username,
        password,
        school_name: schoolName,
        province,
        real_name: realName,
        role: "admin",
        invitation_code: invitationCode
      })
    )
    .then((user) => {
      console.log(`Admin account created for ${user.username}.`);
    })
    .catch((error) => {
      if (error.code === "SQLITE_CONSTRAINT") {
        console.error("Unable to create admin: username already exists.");
        return;
      }

      console.error("Unable to create admin:", error.message);
      process.exitCode = 1;
    });
}

