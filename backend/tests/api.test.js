const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");

const createApp = require("../src/app");
const { connectDB, disconnectDB } = require("../src/db/connect");
const { seedDemoData, DEMO_CREDENTIALS } = require("../src/db/seed");
const User = require("../src/models/User");

describe("JobTrackr MERN API", () => {
  let mongoServer;
  let app;

  before(async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "test-jwt-secret-key";
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  const registerAndLoginUser = async (
    name = "Test User",
    email = "user@example.com",
    password = "Password@1"
  ) => {
    const regRes = await request(app)
      .post("/api/auth/register")
      .send({ name, email, password });
    assert.equal(regRes.status, 201);

    const userDoc = await User.findOne({ email: email.toLowerCase() });
    assert.ok(userDoc.verification_token);

    const verifyRes = await request(app).get(
      `/api/auth/verify-email?token=${userDoc.verification_token}`
    );
    assert.equal(verifyRes.status, 302);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email, password });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.token);

    return { token: loginRes.body.token, user: loginRes.body.user };
  };

  it("GET /api/health returns connected status", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
    assert.equal(res.body.database, "connected");
  });

  it("enforces registration validation, email verification, and login", async () => {
    const weakRes = await request(app).post("/api/auth/register").send({
      name: "Weak",
      email: "weak@example.com",
      password: "short",
    });
    assert.equal(weakRes.status, 400);

    const regRes = await request(app).post("/api/auth/register").send({
      name: "Reva",
      email: "Reva@Example.com",
      password: "Password@1",
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.user.email, "reva@example.com");

    // Unverified login must be blocked
    const unverifiedLogin = await request(app).post("/api/auth/login").send({
      email: "reva@example.com",
      password: "Password@1",
    });
    assert.equal(unverifiedLogin.status, 401);

    // Duplicate email rejected
    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Reva 2",
      email: "reva@example.com",
      password: "Password@1",
    });
    assert.equal(dupRes.status, 400);
  });

  it("supports full company, application, notes, stats, and cascade delete workflow", async () => {
    const { token } = await registerAndLoginUser();
    const authHeader = { Authorization: `Bearer ${token}` };

    // Create company (and verify case-insensitive deduplication)
    const comp1 = await request(app)
      .post("/api/companies")
      .set(authHeader)
      .send({ name: "Frigga Cloud", industry: "Cloud", location: "Remote" });
    assert.equal(comp1.status, 201);

    const compDup = await request(app)
      .post("/api/companies")
      .set(authHeader)
      .send({ name: "frigga cloud" });
    assert.equal(compDup.status, 200);
    assert.equal(compDup.body.id, comp1.body.id);

    // Search companies safely (regex characters escaped)
    const searchRes = await request(app)
      .get("/api/companies?search=Frigga")
      .set(authHeader);
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.length, 1);

    // Reject invalid salary range or bad URL
    const badApp = await request(app)
      .post("/api/applications")
      .set(authHeader)
      .send({
        company_id: comp1.body.id,
        role_title: "Backend Intern",
        salary_min: 1000000,
        salary_max: 500000,
      });
    assert.equal(badApp.status, 400);

    // Create valid application
    const appRes = await request(app)
      .post("/api/applications")
      .set(authHeader)
      .send({
        company_id: comp1.body.id,
        role_title: "Software Developer Intern",
        job_url: "https://frigga.cloud/careers",
        salary_min: 600000,
        salary_max: 800000,
        applied_date: "2026-12-15",
      });
    assert.equal(appRes.status, 201);
    assert.equal(appRes.body.company_name, "Frigga Cloud");
    assert.equal(appRes.body.current_status, "applied");

    // Update status
    const statusRes = await request(app)
      .put(`/api/applications/${appRes.body.id}/status`)
      .set(authHeader)
      .send({ status: "interviewing" });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.current_status, "interviewing");

    // Add note and read application detail
    const noteRes = await request(app)
      .post(`/api/applications/${appRes.body.id}/notes`)
      .set(authHeader)
      .send({ content: "Completed MERN technical assessment" });
    assert.equal(noteRes.status, 201);

    const detailRes = await request(app)
      .get(`/api/applications/${appRes.body.id}`)
      .set(authHeader);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.notes.length, 1);

    // Stats summary and timeline
    const summaryRes = await request(app)
      .get("/api/stats/summary")
      .set(authHeader);
    assert.equal(summaryRes.status, 200);
    assert.deepEqual(summaryRes.body, {
      applied: 0,
      interviewing: 1,
      offer: 0,
      rejected: 0,
    });

    const timelineRes = await request(app)
      .get("/api/stats/timeline")
      .set(authHeader);
    assert.equal(timelineRes.status, 200);
    assert.deepEqual(timelineRes.body, [{ month: "Dec 2026", count: 1 }]);

    // Create & link resume
    const resumeRes = await request(app)
      .post("/api/resumes")
      .set(authHeader)
      .send({
        title: "MERN Intern Resume",
        content: "<p>Full-stack MERN developer</p>",
        application_id: appRes.body.id,
      });
    assert.equal(resumeRes.status, 201);
    assert.equal(resumeRes.body.application_id, appRes.body.id);

    // Delete application -> cascades notes & unlinks resume
    const deleteRes = await request(app)
      .delete(`/api/applications/${appRes.body.id}`)
      .set(authHeader);
    assert.equal(deleteRes.status, 200);

    const resumeAfter = await request(app)
      .get(`/api/resumes/${resumeRes.body.id}`)
      .set(authHeader);
    assert.equal(resumeAfter.status, 200);
    assert.equal(resumeAfter.body.application_id, null);
  });

  it("blocks cross-user access to applications, notes, and resumes", async () => {
    const owner = await registerAndLoginUser("Owner", "owner@example.com");
    const other = await registerAndLoginUser("Other", "other@example.com");

    const comp = await request(app)
      .post("/api/companies")
      .set({ Authorization: `Bearer ${owner.token}` })
      .send({ name: "Acme Corp" });

    const appRes = await request(app)
      .post("/api/applications")
      .set({ Authorization: `Bearer ${owner.token}` })
      .send({ company_id: comp.body.id, role_title: "Full Stack Engineer" });

    const noteRes = await request(app)
      .post(`/api/applications/${appRes.body.id}/notes`)
      .set({ Authorization: `Bearer ${owner.token}` })
      .send({ content: "Private owner note" });

    // Other user cannot read application or add/delete notes
    const getAppOther = await request(app)
      .get(`/api/applications/${appRes.body.id}`)
      .set({ Authorization: `Bearer ${other.token}` });
    assert.equal(getAppOther.status, 404);

    const addNoteOther = await request(app)
      .post(`/api/applications/${appRes.body.id}/notes`)
      .set({ Authorization: `Bearer ${other.token}` })
      .send({ content: "Unauthorized note" });
    assert.equal(addNoteOther.status, 404);

    const delNoteOther = await request(app)
      .delete(`/api/applications/${appRes.body.id}/notes/${noteRes.body.id}`)
      .set({ Authorization: `Bearer ${other.token}` });
    assert.equal(delNoteOther.status, 404);

    // Malformed ObjectId returns 400 cleanly instead of 500
    const badIdRes = await request(app)
      .get("/api/applications/not-a-valid-object-id")
      .set({ Authorization: `Bearer ${owner.token}` });
    assert.equal(badIdRes.status, 400);
  });

  it("seeds a verified demo account when database is empty", async () => {
    const first = await seedDemoData();
    assert.equal(first.seeded, true);

    const second = await seedDemoData();
    assert.equal(second.seeded, false);

    const loginRes = await request(app).post("/api/auth/login").send({
      email: DEMO_CREDENTIALS.email,
      password: DEMO_CREDENTIALS.password,
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.token);

    const appsRes = await request(app)
      .get("/api/applications")
      .set({ Authorization: `Bearer ${loginRes.body.token}` });
    assert.equal(appsRes.status, 200);
    assert.equal(appsRes.body.length, 3);
  });
});
