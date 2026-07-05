require("./config/env");

const { createApp } = require("./app");
const { initializeDatabase } = require("./database");

const port = process.env.PORT || 3000;

initializeDatabase()
  .then(() => {
    const app = createApp();

    app.listen(port, () => {
      console.log(`AI Coding Platform server running at http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize database:", error);
    process.exitCode = 1;
  });

