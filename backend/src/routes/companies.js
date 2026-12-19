const express = require("express");
const Company = require("../models/Company");
const protect = require("../middleware/authMiddleware");
const { escapeRegex } = require("../utils/validators");

const router = express.Router();

// GET /api/companies?search=google
router.get("/", protect, async (req, res) => {
  const { search } = req.query;

  let companies;
  if (search && String(search).trim()) {
    const pattern = new RegExp(escapeRegex(String(search).trim()), "i");
    companies = await Company.find({ name: pattern }).sort({ name: 1 }).limit(10);
  } else {
    companies = await Company.find().sort({ name: 1 }).limit(20);
  }

  return res.json(companies.map((c) => c.toJSON()));
});

// POST /api/companies
router.post("/", protect, async (req, res) => {
  const { name, industry, location } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ message: "Company name is required" });
  }

  const trimmedName = String(name).trim();
  const existing = await Company.findOne({ name_lower: trimmedName.toLowerCase() });
  if (existing) {
    return res.json(existing.toJSON());
  }

  const created = await Company.create({
    name: trimmedName,
    industry: industry ? String(industry).trim() : null,
    location: location ? String(location).trim() : null,
  });

  return res.status(201).json(created.toJSON());
});

module.exports = router;
