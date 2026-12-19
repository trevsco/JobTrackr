const express = require("express");
const Application = require("../models/Application");
const Note = require("../models/Note");
const protect = require("../middleware/authMiddleware");
const { isValidObjectId } = require("../utils/validators");

const router = express.Router({ mergeParams: true });

// Ensure the parent application exists and belongs to the authenticated user
const verifyApplicationOwnership = async (applicationId, userId) => {
  if (!isValidObjectId(applicationId)) {
    return { error: { status: 400, message: "Invalid application identifier" } };
  }
  const exists = await Application.exists({ _id: applicationId, user_id: userId });
  if (!exists) {
    return { error: { status: 404, message: "Application not found" } };
  }
  return { error: null };
};

// GET /api/applications/:id/notes
router.get("/", protect, async (req, res) => {
  const { error } = await verifyApplicationOwnership(req.params.id, req.user.id);
  if (error) return res.status(error.status).json({ message: error.message });

  const notes = await Note.find({
    application_id: req.params.id,
    user_id: req.user.id,
  }).sort({ created_at: -1 });

  return res.json(notes.map((n) => n.toJSON()));
});

// POST /api/applications/:id/notes
router.post("/", protect, async (req, res) => {
  const { error } = await verifyApplicationOwnership(req.params.id, req.user.id);
  if (error) return res.status(error.status).json({ message: error.message });

  const { content } = req.body;
  if (!content || !String(content).trim()) {
    return res.status(400).json({ message: "Note content cannot be empty" });
  }

  const created = await Note.create({
    application_id: req.params.id,
    user_id: req.user.id,
    content: String(content).trim(),
  });

  return res.status(201).json(created.toJSON());
});

// DELETE /api/applications/:id/notes/:noteId
router.delete("/:noteId", protect, async (req, res) => {
  const { error } = await verifyApplicationOwnership(req.params.id, req.user.id);
  if (error) return res.status(error.status).json({ message: error.message });

  if (!isValidObjectId(req.params.noteId)) {
    return res.status(400).json({ message: "Invalid note identifier" });
  }

  const deleted = await Note.findOneAndDelete({
    _id: req.params.noteId,
    application_id: req.params.id,
    user_id: req.user.id,
  });

  if (!deleted) {
    return res.status(404).json({ message: "Note not found" });
  }

  return res.json({ message: "Note deleted" });
});

module.exports = router;
