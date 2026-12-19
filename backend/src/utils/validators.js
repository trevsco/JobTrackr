const mongoose = require("mongoose");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/;

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isValidEmail = (email) =>
  typeof email === "string" && EMAIL_REGEX.test(email.trim());

const isStrongPassword = (password) =>
  typeof password === "string" && PASSWORD_REGEX.test(password);

const parseOptionalUrl = (url) => {
  if (url === undefined || url === null || String(url).trim() === "") {
    return { valid: true, value: null };
  }
  try {
    const parsed = new URL(String(url).trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, message: "Job URL must start with http:// or https://" };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, message: "Job URL must be a valid URL" };
  }
};

const parseSalaryRange = (salaryMin, salaryMax) => {
  const parseOne = (val, label) => {
    if (val === undefined || val === null || val === "") {
      return { valid: true, value: null };
    }
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) {
      return { valid: false, message: `${label} must be a non-negative number` };
    }
    return { valid: true, value: Math.round(num) };
  };

  const minRes = parseOne(salaryMin, "Minimum salary");
  if (!minRes.valid) return minRes;

  const maxRes = parseOne(salaryMax, "Maximum salary");
  if (!maxRes.valid) return maxRes;

  if (
    minRes.value !== null &&
    maxRes.value !== null &&
    minRes.value > maxRes.value
  ) {
    return {
      valid: false,
      message: "Minimum salary cannot exceed maximum salary",
    };
  }

  return { valid: true, min: minRes.value, max: maxRes.value };
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = {
  isValidObjectId,
  isValidEmail,
  isStrongPassword,
  parseOptionalUrl,
  parseSalaryRange,
  escapeRegex,
};
