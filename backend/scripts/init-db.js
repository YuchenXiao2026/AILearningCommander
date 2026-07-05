require("../config/env");

const { initializeDatabase } = require("../database");

initializeDatabase()
  .then(() => {
    console.log("SQLite database initialized.");
  })
  .catch((error) => {
    console.error("Failed to initialize SQLite database:", error);
    process.exitCode = 1;
  });

