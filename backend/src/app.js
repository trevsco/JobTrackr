const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const applicationRoutes = require("./routes/applications");
const companyRoutes = require("./routes/companies");
const statsRoutes = require("./routes/stats");
const noteRoutes = require("./routes/notes");
const resumeRoutes = require("./routes/resumes");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

const createApp = () => {
  const app = express();

  const configuredOrigins = (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set(["http://localhost:5173", ...configuredOrigins])
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));

  app.get("/", (_req, res) => {
    res.json({ message: "JobTrackr API is live" });
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      database:
        mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/applications", applicationRoutes);
  app.use("/api/applications/:id/notes", noteRoutes);
  app.use("/api/companies", companyRoutes);
  app.use("/api/stats", statsRoutes);
  app.use("/api/resumes", resumeRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
