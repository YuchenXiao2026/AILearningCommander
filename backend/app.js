const path = require("path");
const express = require("express");

const apiRoutes = require("./api");

function createApp() {
  const app = express();

  app.use(express.json({ limit: "5mb" }));
  app.use("/api", apiRoutes);
  app.use(express.static(path.join(__dirname, "../frontend")));
  app.use((error, req, res, next) => {
    console.error("Unhandled server error:", error);
    res.status(500).json({
      success: false,
      message: "Unexpected server error.",
      data: null
    });
  });

  return app;
}

module.exports = {
  createApp
};
