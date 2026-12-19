const mongoose = require("mongoose");

const companySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Company name is required"],
      trim: true,
      maxlength: [150, "Company name cannot exceed 150 characters"],
    },
    name_lower: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    industry: {
      type: String,
      default: null,
      trim: true,
      maxlength: [100, "Industry cannot exceed 100 characters"],
    },
    location: {
      type: String,
      default: null,
      trim: true,
      maxlength: [100, "Location cannot exceed 100 characters"],
    },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  }
);

companySchema.pre("validate", function () {
  if (this.name) {
    this.name_lower = this.name.trim().toLowerCase();
  }
});

companySchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.name_lower;
    return ret;
  },
});

module.exports = mongoose.model("Company", companySchema);
