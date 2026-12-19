const express = require("express");
const mongoose = require("mongoose");
const Application = require("../models/Application");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// GET /api/stats/summary
router.get("/summary", protect, async (req, res) => {
  const userObjectId = new mongoose.Types.ObjectId(req.user.id);

  const grouped = await Application.aggregate([
    { $match: { user_id: userObjectId } },
    { $group: { _id: "$current_status", count: { $sum: 1 } } },
  ]);

  const summary = { applied: 0, interviewing: 0, offer: 0, rejected: 0 };
  grouped.forEach((row) => {
    if (Object.prototype.hasOwnProperty.call(summary, row._id)) {
      summary[row._id] = row.count;
    }
  });

  return res.json(summary);
});

// GET /api/stats/timeline
router.get("/timeline", protect, async (req, res) => {
  const userObjectId = new mongoose.Types.ObjectId(req.user.id);

  const grouped = await Application.aggregate([
    { $match: { user_id: userObjectId } },
    {
      $group: {
        _id: {
          year: { $year: "$applied_date" },
          month: { $month: "$applied_date" },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
  ]);

  const timeline = grouped.map((row) => ({
    month: `${MONTH_NAMES[row._id.month - 1]} ${row._id.year}`,
    count: row.count,
  }));

  return res.json(timeline);
});

module.exports = router;
