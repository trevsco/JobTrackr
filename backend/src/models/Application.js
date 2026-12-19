const mongoose = require("mongoose");

const VALID_STATUSES = ["applied", "interviewing", "offer", "rejected"];

const applicationSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    company_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Company is required"],
    },
    role_title: {
      type: String,
      required: [true, "Role title is required"],
      trim: true,
      maxlength: [150, "Role title cannot exceed 150 characters"],
    },
    job_url: {
      type: String,
      default: null,
      trim: true,
    },
    current_status: {
      type: String,
      enum: VALID_STATUSES,
      default: "applied",
    },
    salary_min: {
      type: Number,
      default: null,
      min: [0, "Minimum salary cannot be negative"],
    },
    salary_max: {
      type: Number,
      default: null,
      min: [0, "Maximum salary cannot be negative"],
    },
    applied_date: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  }
);

applicationSchema.index({ user_id: 1, applied_date: -1 });

applicationSchema.statics.VALID_STATUSES = VALID_STATUSES;

/**
 * Formats an Application document (optionally with populated company_id)
 * to match the flat API contract expected by the React frontend.
 */
applicationSchema.methods.toApiResponse = function () {
  const obj = this.toObject({ virtuals: false });
  const company =
    obj.company_id && typeof obj.company_id === "object" && obj.company_id.name
      ? obj.company_id
      : null;

  return {
    id: obj._id.toString(),
    user_id: obj.user_id.toString(),
    company_id: company ? company._id.toString() : obj.company_id.toString(),
    company_name: company ? company.name : null,
    industry: company ? company.industry ?? null : null,
    location: company ? company.location ?? null : null,
    role_title: obj.role_title,
    job_url: obj.job_url ?? null,
    current_status: obj.current_status,
    salary_min: obj.salary_min ?? null,
    salary_max: obj.salary_max ?? null,
    applied_date: obj.applied_date,
    created_at: obj.created_at,
    updated_at: obj.updated_at,
  };
};

module.exports = mongoose.model("Application", applicationSchema);
