const multer = require("multer");

const notFoundHandler = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

const errorHandler = (err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "File size must be 5MB or less" });
    }
    return res.status(400).json({ message: err.message });
  }

  if (err?.message === "Only PDF or Word documents are allowed") {
    return res.status(400).json({ message: err.message });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }

  if (err.name === "CastError") {
    return res.status(400).json({ message: "Invalid identifier format" });
  }

  if (err.name === "ValidationError") {
    const firstError = Object.values(err.errors)[0]?.message || "Validation failed";
    return res.status(400).json({ message: firstError });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: "A record with this value already exists" });
  }

  const status = err.statusCode || 500;
  const message =
    status >= 500 ? "Something went wrong, try again" : err.message;

  if (status >= 500 && process.env.NODE_ENV !== "test") {
    console.error("Unhandled server error:", err);
  }

  return res.status(status).json({ message });
};

module.exports = { notFoundHandler, errorHandler };
