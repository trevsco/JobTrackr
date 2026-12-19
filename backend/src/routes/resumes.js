const express = require("express");
const multer = require("multer");
const Resume = require("../models/Resume");
const Application = require("../models/Application");
const protect = require("../middleware/authMiddleware");
const cloudinary = require("../utils/cloudinary");
const { isValidObjectId } = require("../utils/validators");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only PDF or Word documents are allowed"));
  },
});

const validateOptionalApplication = async (applicationId, userId) => {
  if (!applicationId) return { valid: true, value: null };
  if (!isValidObjectId(applicationId)) {
    return { valid: false, status: 400, message: "Invalid application identifier" };
  }
  const owned = await Application.exists({ _id: applicationId, user_id: userId });
  if (!owned) {
    return { valid: false, status: 404, message: "Application not found" };
  }
  return { valid: true, value: applicationId };
};

// GET /api/resumes
router.get("/", protect, async (req, res) => {
  const resumes = await Resume.find({ user_id: req.user.id }).sort({ updated_at: -1 });
  return res.json(resumes.map((r) => r.toJSON()));
});

// GET /api/resumes/application/:applicationId
router.get("/application/:applicationId", protect, async (req, res) => {
  if (!isValidObjectId(req.params.applicationId)) {
    return res.status(400).json({ message: "Invalid application identifier" });
  }

  const resumes = await Resume.find({
    application_id: req.params.applicationId,
    user_id: req.user.id,
  }).sort({ updated_at: -1 });

  return res.json(resumes.map((r) => r.toJSON()));
});

// POST /api/resumes/upload
router.post("/upload", protect, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No file provided" });
  }

  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    return res.status(503).json({
      message: "File upload service (Cloudinary) is not configured",
    });
  }

  const { application_id, title } = req.body;
  const appCheck = await validateOptionalApplication(application_id, req.user.id);
  if (!appCheck.valid) {
    return res.status(appCheck.status).json({ message: appCheck.message });
  }

  const uploadResult = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: "raw",
        folder: `jobtracker/resumes/${req.user.id}`,
        public_id: `${Date.now()}-${req.file.originalname}`,
      },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(req.file.buffer);
  });

  const created = await Resume.create({
    user_id: req.user.id,
    application_id: appCheck.value,
    title: (title && String(title).trim()) || req.file.originalname,
    source: "uploaded",
    file_url: uploadResult.secure_url,
    file_name: req.file.originalname,
  });

  return res.status(201).json(created.toJSON());
});

// PUT /api/resumes/:id/link
router.put("/:id/link", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resume identifier" });
  }

  const { application_id } = req.body;
  const appCheck = await validateOptionalApplication(application_id, req.user.id);
  if (!appCheck.valid) {
    return res.status(appCheck.status).json({ message: appCheck.message });
  }

  const updated = await Resume.findOneAndUpdate(
    { _id: req.params.id, user_id: req.user.id },
    { $set: { application_id: appCheck.value } },
    { new: true }
  );

  if (!updated) {
    return res.status(404).json({ message: "Resume not found" });
  }

  return res.json(updated.toJSON());
});

// GET /api/resumes/:id
router.get("/:id", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resume identifier" });
  }

  const resume = await Resume.findOne({ _id: req.params.id, user_id: req.user.id });
  if (!resume) {
    return res.status(404).json({ message: "Resume not found" });
  }

  return res.json(resume.toJSON());
});

// POST /api/resumes
router.post("/", protect, async (req, res) => {
  const { title, content, application_id } = req.body;

  if (!title || !String(title).trim()) {
    return res.status(400).json({ message: "Resume title is required" });
  }

  const appCheck = await validateOptionalApplication(application_id, req.user.id);
  if (!appCheck.valid) {
    return res.status(appCheck.status).json({ message: appCheck.message });
  }

  const created = await Resume.create({
    user_id: req.user.id,
    application_id: appCheck.value,
    title: String(title).trim(),
    content: content || "",
    source: "builder",
  });

  return res.status(201).json(created.toJSON());
});

// PUT /api/resumes/:id
router.put("/:id", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resume identifier" });
  }

  const { title, content, application_id } = req.body;
  if (!title || !String(title).trim()) {
    return res.status(400).json({ message: "Resume title is required" });
  }

  const appCheck = await validateOptionalApplication(application_id, req.user.id);
  if (!appCheck.valid) {
    return res.status(appCheck.status).json({ message: appCheck.message });
  }

  const updated = await Resume.findOneAndUpdate(
    { _id: req.params.id, user_id: req.user.id },
    {
      $set: {
        title: String(title).trim(),
        content: content || "",
        application_id: appCheck.value,
      },
    },
    { new: true, runValidators: true }
  );

  if (!updated) {
    return res.status(404).json({ message: "Resume not found" });
  }

  return res.json(updated.toJSON());
});

// DELETE /api/resumes/:id
router.delete("/:id", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid resume identifier" });
  }

  const deleted = await Resume.findOneAndDelete({
    _id: req.params.id,
    user_id: req.user.id,
  });

  if (!deleted) {
    return res.status(404).json({ message: "Resume not found" });
  }

  return res.json({ message: "Resume deleted" });
});

module.exports = router;
