const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    application_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Resume title is required"],
      trim: true,
      maxlength: [150, "Resume title cannot exceed 150 characters"],
    },
    content: {
      type: String,
      default: "",
    },
    source: {
      type: String,
      enum: ["builder", "uploaded"],
      default: "builder",
    },
    file_url: {
      type: String,
      default: null,
    },
    file_name: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  }
);

resumeSchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    ret.user_id = ret.user_id.toString();
    ret.application_id = ret.application_id ? ret.application_id.toString() : null;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Resume", resumeSchema);
