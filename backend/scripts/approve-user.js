require("../config/env");

const { activateUser, initializeDatabase } = require("../database");

const [username] = process.argv.slice(2);

if (!username) {
  console.error("Usage: npm run approve-user -- <username>");
  process.exitCode = 1;
} else {
  initializeDatabase()
    .then(() => activateUser(username))
    .then((wasActivated) => {
      if (!wasActivated) {
        console.error(`Unable to activate user: ${username} was not found.`);
        process.exitCode = 1;
        return;
      }

      console.log(`User activated: ${username}`);
    })
    .catch((error) => {
      console.error("Unable to activate user:", error.message);
      process.exitCode = 1;
    });
}

