const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const { sendVerificationEmail } = require("../utils/emailService");
const { isValidEmail, isStrongPassword } = require("../utils/validators");

const router = express.Router();

const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }
  return jwt.sign(
    { id: user._id.toString(), email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !String(name).trim() || !email || !password) {
    return res.status(400).json({ message: "Please fill in all fields" });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid email address" });
  }

  if (!isStrongPassword(password)) {
    return res.status(400).json({
      message:
        "Password must be 8+ characters with uppercase, lowercase, number and special character",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(400).json({ message: "Email already in use" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const autoVerify = process.env.AUTO_VERIFY_ON_REGISTER === "true";
  const verificationToken = autoVerify ? null : crypto.randomBytes(32).toString("hex");

  const newUser = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password_hash: hashedPassword,
    verified: autoVerify,
    verification_token: verificationToken,
  });

  if (!autoVerify) {
    try {
      await sendVerificationEmail(normalizedEmail, newUser.name, verificationToken);
    } catch (emailErr) {
      console.error("Email sending failed:", emailErr.message);
    }
  }

  return res.status(201).json({
    message: autoVerify
      ? "Account created and verified! You can now log in."
      : "Account created! Please check your email to verify your account.",
    user: newUser.toJSON(),
  });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Please enter email and password" });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  if (!user.verified) {
    return res.status(401).json({
      message: "Please verify your email before logging in. Check your inbox.",
    });
  }

  return res.json({
    message: "Logged in successfully",
    token: generateToken(user),
    user: user.toJSON(),
  });
});

// GET /api/auth/verify-email
router.get("/verify-email", async (req, res) => {
  const { token } = req.query;

  if (!token || typeof token !== "string") {
    return res.status(400).json({ message: "Verification token is required" });
  }

  const user = await User.findOneAndUpdate(
    { verification_token: token },
    { $set: { verified: true, verification_token: null } },
    { new: true }
  );

  if (!user) {
    return res.status(400).json({ message: "Invalid or expired verification link" });
  }

  const frontendUrl = process.env.CLIENT_URL || "http://localhost:5173";
  return res.redirect(`${frontendUrl}/login?verified=true`);
});

module.exports = router;
