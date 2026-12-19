const express = require("express");
const Application = require("../models/Application");
const Company = require("../models/Company");
const Note = require("../models/Note");
const Resume = require("../models/Resume");
const protect = require("../middleware/authMiddleware");
const {
  isValidObjectId,
  parseOptionalUrl,
  parseSalaryRange,
} = require("../utils/validators");

const router = express.Router();

// GET /api/applications
router.get("/", protect, async (req, res) => {
  const applications = await Application.find({ user_id: req.user.id })
    .populate("company_id", "name industry location")
    .sort({ applied_date: -1, created_at: -1 });

  return res.json(applications.map((app) => app.toApiResponse()));
});

// POST /api/applications
router.post("/", protect, async (req, res) => {
  const {
    company_id,
    role_title,
    job_url,
    salary_min,
    salary_max,
    applied_date,
    current_status,
  } = req.body;

  if (!role_title || !String(role_title).trim() || !company_id) {
    return res.status(400).json({ message: "Role title and company are required" });
  }

  if (!isValidObjectId(company_id)) {
    return res.status(400).json({ message: "Invalid company identifier" });
  }

  const company = await Company.findById(company_id);
  if (!company) {
    return res.status(404).json({ message: "Selected company not found" });
  }

  const urlCheck = parseOptionalUrl(job_url);
  if (!urlCheck.valid) {
    return res.status(400).json({ message: urlCheck.message });
  }

  const salaryCheck = parseSalaryRange(salary_min, salary_max);
  if (!salaryCheck.valid) {
    return res.status(400).json({ message: salaryCheck.message });
  }

  const statusToSave = current_status || "applied";
  if (!Application.VALID_STATUSES.includes(statusToSave)) {
    return res.status(400).json({ message: "Invalid status value" });
  }

  let parsedDate = new Date();
  if (applied_date) {
    parsedDate = new Date(applied_date);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: "Invalid applied date" });
    }
  }

  const created = await Application.create({
    user_id: req.user.id,
    company_id,
    role_title: String(role_title).trim(),
    job_url: urlCheck.value,
    current_status: statusToSave,
    salary_min: salaryCheck.min,
    salary_max: salaryCheck.max,
    applied_date: parsedDate,
  });

  await created.populate("company_id", "name industry location");
  return res.status(201).json(created.toApiResponse());
});

// GET /api/applications/:id
router.get("/:id", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid application identifier" });
  }

  const app = await Application.findOne({
    _id: req.params.id,
    user_id: req.user.id,
  }).populate("company_id", "name industry location");

  if (!app) {
    return res.status(404).json({ message: "Application not found" });
  }

  const notes = await Note.find({
    application_id: req.params.id,
    user_id: req.user.id,
  }).sort({ created_at: -1 });

  return res.json({
    ...app.toApiResponse(),
    notes: notes.map((n) => n.toJSON()),
  });
});

// PUT /api/applications/:id/status
router.put("/:id/status", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid application identifier" });
  }

  const { status } = req.body;
  if (!Application.VALID_STATUSES.includes(status)) {
    return res.status(400).json({ message: "Invalid status value" });
  }

  const updated = await Application.findOneAndUpdate(
    { _id: req.params.id, user_id: req.user.id },
    { $set: { current_status: status } },
    { new: true }
  ).populate("company_id", "name industry location");

  if (!updated) {
    return res.status(404).json({ message: "Application not found" });
  }

  return res.json(updated.toApiResponse());
});

// PUT /api/applications/:id
router.put("/:id", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid application identifier" });
  }

  const { role_title, job_url, salary_min, salary_max } = req.body;

  if (!role_title || !String(role_title).trim()) {
    return res.status(400).json({ message: "Role title is required" });
  }

  const urlCheck = parseOptionalUrl(job_url);
  if (!urlCheck.valid) {
    return res.status(400).json({ message: urlCheck.message });
  }

  const salaryCheck = parseSalaryRange(salary_min, salary_max);
  if (!salaryCheck.valid) {
    return res.status(400).json({ message: salaryCheck.message });
  }

  const updated = await Application.findOneAndUpdate(
    { _id: req.params.id, user_id: req.user.id },
    {
      $set: {
        role_title: String(role_title).trim(),
        job_url: urlCheck.value,
        salary_min: salaryCheck.min,
        salary_max: salaryCheck.max,
      },
    },
    { new: true, runValidators: true }
  ).populate("company_id", "name industry location");

  if (!updated) {
    return res.status(404).json({ message: "Application not found" });
  }

  return res.json(updated.toApiResponse());
});

// DELETE /api/applications/:id
router.delete("/:id", protect, async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid application identifier" });
  }

  const deleted = await Application.findOneAndDelete({
    _id: req.params.id,
    user_id: req.user.id,
  });

  if (!deleted) {
    return res.status(404).json({ message: "Application not found" });
  }

  await Promise.all([
    Note.deleteMany({ application_id: req.params.id }),
    Resume.updateMany(
      { application_id: req.params.id, user_id: req.user.id },
      { $set: { application_id: null } }
    ),
  ]);

  return res.json({ message: "Application deleted successfully" });
});

module.exports = router;
