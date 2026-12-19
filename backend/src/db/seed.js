const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Company = require("../models/Company");
const Application = require("../models/Application");
const Note = require("../models/Note");
const Resume = require("../models/Resume");

const DEMO_CREDENTIALS = {
  name: "Demo User",
  email: "demo@jobtrackr.dev",
  password: "Demo@1234",
};

const upsertCompany = async ({ name, industry, location }) => {
  const nameLower = name.trim().toLowerCase();
  return Company.findOneAndUpdate(
    { name_lower: nameLower },
    {
      $setOnInsert: {
        name: name.trim(),
        name_lower: nameLower,
        industry,
        location,
      },
    },
    { upsert: true, new: true }
  );
};

/**
 * Seeds a verified demo user and sample MERN job-tracking data
 * if the demo user does not exist yet.
 */
const seedDemoData = async () => {
  const existingDemoUser = await User.findOne({ email: DEMO_CREDENTIALS.email });
  if (existingDemoUser) {
    return { seeded: false };
  }

  const passwordHash = await bcrypt.hash(DEMO_CREDENTIALS.password, 10);
  const demoUser = await User.create({
    name: DEMO_CREDENTIALS.name,
    email: DEMO_CREDENTIALS.email,
    password_hash: passwordHash,
    verified: true,
    verification_token: null,
  });

  const companies = await Promise.all([
    upsertCompany({
      name: "Frigga Cloud Labs",
      industry: "Cloud & DevOps",
      location: "Remote",
    }),
    upsertCompany({
      name: "Acme Tech",
      industry: "SaaS",
      location: "Bengaluru",
    }),
    upsertCompany({
      name: "Nova Systems",
      industry: "FinTech",
      location: "Hyderabad",
    }),
  ]);

  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 14);

  const createdApps = await Application.insertMany([
    {
      user_id: demoUser._id,
      company_id: companies[0]._id,
      role_title: "Software Developer Intern (MERN)",
      job_url: "https://frigga.cloud",
      current_status: "interviewing",
      salary_min: 400000,
      salary_max: 600000,
      applied_date: now,
    },
    {
      user_id: demoUser._id,
      company_id: companies[1]._id,
      role_title: "Full Stack Engineer Intern",
      job_url: "https://example.com/jobs/fullstack",
      current_status: "applied",
      salary_min: 500000,
      salary_max: 700000,
      applied_date: now,
    },
    {
      user_id: demoUser._id,
      company_id: companies[2]._id,
      role_title: "Backend Node.js Developer",
      job_url: "https://example.com/jobs/backend",
      current_status: "offer",
      salary_min: 800000,
      salary_max: 1000000,
      applied_date: lastMonth,
    },
  ]);

  await Note.create({
    application_id: createdApps[0]._id,
    user_id: demoUser._id,
    content: "Completed MERN technical assessment and backend API tests.",
  });

  await Resume.create({
    user_id: demoUser._id,
    application_id: createdApps[0]._id,
    title: "MERN Stack Developer Resume",
    content:
      "<h2>Skills</h2><p>MongoDB, Express.js, React.js, Node.js, REST APIs, JWT Authentication</p>",
    source: "builder",
  });

  return { seeded: true, email: DEMO_CREDENTIALS.email };
};

if (require.main === module) {
  require("dotenv").config();
  const { connectDB, disconnectDB } = require("./connect");

  connectDB()
    .then(async () => {
      const result = await seedDemoData();
      console.log(
        result.seeded
          ? `Demo user seeded (${DEMO_CREDENTIALS.email} / ${DEMO_CREDENTIALS.password})`
          : "Demo user already exists; skipping seed."
      );
    })
    .catch((err) => {
      console.error("Seed failed:", err.message);
      process.exitCode = 1;
    })
    .finally(() => disconnectDB());
}

module.exports = { seedDemoData, DEMO_CREDENTIALS };
