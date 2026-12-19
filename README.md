# JobTrackr

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) job application tracking platform designed for students and developers actively managing their job search. Track every application, organize interview stages on a Kanban board, manage tailored resumes, attach notes, and visualize application progress over time.

---

## 1. Project Name and Description

**JobTrackr** solves the common problem of losing track of job applications, interview stages, company details, and tailored resume versions across spreadsheets and emails. It centralizes the entire job-hunting workflow into one authenticated web application backed by MongoDB.

---

## 2. Features and Functionality

- **User Authentication & Email Verification**
  - Secure signup and login with `bcryptjs` password hashing and JWT (`jsonwebtoken`) bearer authentication.
  - Password strength indicator on registration enforcing uppercase, lowercase, numeric, special characters, and minimum length.
  - Token-based email verification via Resend (with a local development console fallback when `RESEND_API_KEY` is omitted).
- **Application Management (CRUD)**
  - Create, inspect, update status, and delete job applications with role title, company, salary range validation, job URL validation, and applied date.
  - Cascade cleanup deletes associated notes and unlinks resumes when an application is removed.
- **Company Directory & Autocomplete**
  - Case-insensitive company search and deduplication when creating new applications.
- **Interactive Kanban Board**
  - Drag-and-drop applications across `Applied`, `Interviewing`, `Offer`, and `Rejected` columns using `@hello-pangea/dnd`, synced immediately to MongoDB.
- **Analytics Dashboard**
  - Summary status cards and a chronological monthly bar chart built with Recharts (`/api/stats/summary` and `/api/stats/timeline`).
  - Search by role or company and filter by application status.
- **Notes per Application**
  - Timestamped interview prep and follow-up notes per application with strict user-ownership verification.
- **Resume Builder & File Attachments**
  - Rich-text resume editor (`react-quill-new`) with PDF print/export and optional linking to specific job applications.
  - Optional PDF/DOC/DOCX file upload via Multer + Cloudinary.
- **Light / Dark Theme**
  - Persistent theme toggle stored in `localStorage`.

---

## 3. Technologies Used

### MERN Core
- **MongoDB** (with **Mongoose** ODM for schemas, indexes, population, and aggregation pipelines)
- **Express.js** v5 (REST API routing, CORS, centralized error handling)
- **React.js** v19 + **Vite** (SPA frontend, Context API for auth and theming)
- **Node.js** (Backend runtime and native `node --test` runner)

### Supporting Libraries & Tools
- **Backend:** `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors`, `multer`, `cloudinary`, `resend`, `supertest`, `mongodb-memory-server`
- **Frontend:** `react-router-dom`, `axios`, `recharts`, `@hello-pangea/dnd`, `react-quill-new`, `react-hot-toast`

---

## 4. Application Architecture

```text
JobTrackr/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   └── connect.js            # MongoDB connection & teardown helpers
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js     # JWT Bearer token & ObjectId verification
│   │   │   └── errorMiddleware.js    # Centralized 404, Mongoose, Multer & JSON error handling
│   │   ├── models/
│   │   │   ├── User.js               # User schema + safe JSON serialization
│   │   │   ├── Company.js            # Case-insensitive deduplicated company schema
│   │   │   ├── Application.js        # Job application schema + company populate formatter
│   │   │   ├── Note.js               # Application notes schema (user + application scoped)
│   │   │   └── Resume.js             # Builder/uploaded resume schema
│   │   ├── routes/
│   │   │   ├── auth.js               # Register, login, email verification
│   │   │   ├── applications.js       # Applications CRUD, status updates, cascade cleanup
│   │   │   ├── companies.js          # Company search & deduplicated creation
│   │   │   ├── notes.js              # Ownership-verified application notes CRUD
│   │   │   ├── resumes.js            # Resume builder CRUD, linking & file upload
│   │   │   └── stats.js              # MongoDB aggregation summary & timeline
│   │   ├── utils/
│   │   │   ├── cloudinary.js         # Cloudinary SDK configuration
│   │   │   ├── emailService.js       # Resend email sender + local dev console fallback
│   │   │   └── validators.js         # ObjectId, email, password, URL, salary & regex helpers
│   │   └── app.js                    # Express application factory (testable without port binding)
│   ├── tests/
│   │   └── api.test.js               # End-to-end API & MongoDB integration tests
│   ├── index.js                      # Server entrypoint (connects MongoDB & starts HTTP server)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/axios.js              # Axios instance with JWT request interceptor
│   │   ├── components/               # Navbar, StatCard, StatusBadge
│   │   ├── context/                  # AuthContext, ThemeContext
│   │   ├── pages/                    # Login, Register, VerifyEmail, Dashboard, KanbanBoard,
│   │   │                             # AddApplication, ApplicationDetail, ResumeList, ResumeEditor
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
└── package.json                      # Root convenience scripts
```

### API Overview

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/api/health` | API and MongoDB connection status | No |
| `POST` | `/api/auth/register` | Register user & create verification token | No |
| `POST` | `/api/auth/login` | Authenticate user & issue JWT | No |
| `GET` | `/api/auth/verify-email` | Verify account via token | No |
| `GET` | `/api/applications` | List authenticated user's applications | Yes |
| `POST` | `/api/applications` | Create application (validated) | Yes |
| `GET` | `/api/applications/:id` | Get application details & notes | Yes |
| `PUT` | `/api/applications/:id` | Update application details | Yes |
| `PUT` | `/api/applications/:id/status` | Update Kanban/application status | Yes |
| `DELETE` | `/api/applications/:id` | Delete application, notes & resume links | Yes |
| `GET` | `/api/applications/:id/notes` | List notes for owned application | Yes |
| `POST` | `/api/applications/:id/notes` | Add note to owned application | Yes |
| `DELETE` | `/api/applications/:id/notes/:noteId` | Delete owned note | Yes |
| `GET` | `/api/companies` | Search/list companies | Yes |
| `POST` | `/api/companies` | Create or reuse existing company | Yes |
| `GET` | `/api/stats/summary` | Application counts by status | Yes |
| `GET` | `/api/stats/timeline` | Monthly application counts | Yes |
| `GET` | `/api/resumes` | List user's resumes | Yes |
| `POST` | `/api/resumes` | Create builder resume | Yes |
| `POST` | `/api/resumes/upload` | Upload PDF/DOCX resume to Cloudinary | Yes |
| `PUT` | `/api/resumes/:id/link` | Link resume to owned application | Yes |
| `GET` / `PUT` / `DELETE` | `/api/resumes/:id` | Read, update, or delete resume | Yes |

---

## 5. Setup and Installation Instructions

### Prerequisites
- **Node.js** 18+ (tested with Node v24)
- **MongoDB** (local `mongod` service or a MongoDB Atlas connection string)
- *(Optional)* Resend API key for sending real verification emails
- *(Optional)* Cloudinary credentials for uploading PDF/DOCX resume files

### Installation

```bash
# 1. Install backend dependencies
cd backend
npm install

# 2. Install frontend dependencies
cd ../frontend
npm install
```

### Environment Configuration

Create `backend/.env` from `backend/.env.example`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/jobtrackr
JWT_SECRET=replace_with_a_long_random_secret
API_URL=http://localhost:5000
CLIENT_URL=http://localhost:5173

# Optional: Resend email verification (logs verification URL to console if omitted)
RESEND_API_KEY=
EMAIL_FROM=JobTrackr <onboarding@resend.dev>
AUTO_VERIFY_ON_REGISTER=false

# Optional: Cloudinary for PDF/DOCX resume uploads
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## 6. Instructions to Run the Application

### Run Backend Server
```bash
cd backend
npm run dev
```
The API starts on `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

In development, if the database has no users yet, a pre-verified demo account is seeded automatically (disable with `SEED_DEMO=false`, or run manually with `npm run seed`):
- **Email:** `demo@jobtrackr.dev`
- **Password:** `Demo@1234`

### Run Frontend Development Server
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.

### Run Automated Tests & Build Verification
```bash
# Backend integration tests (uses in-memory MongoDB via mongodb-memory-server)
cd backend
npm test

# Frontend lint & production build
cd ../frontend
npm run lint
npm run build
```

---

## 7. Screenshots / Demonstration

### Dashboard & Analytics
![JobTrackr Dashboard](./screenshots/dashboard.jpg)

### Application Board (Kanban View)
![JobTrackr Kanban Board](./screenshots/kanban-board.jpg)

### Applications List & Status Filters
![JobTrackr Applications List](./screenshots/applications-list.jpg)

### Add New Application
![JobTrackr Add Application](./screenshots/add-application.jpg)

### Resumes
![JobTrackr Resumes](./screenshots/resumes.png)

### Login
![JobTrackr Login](./screenshots/login.jpg)

---

## 8. AI Development Experience (Code0)

During development, **Code0** (`frigga.code0` VS Code extension) was used as an interactive engineering assistant to analyze the existing project structure, accelerate the database migration to MongoDB/Mongoose, identify authorization and input-validation gaps, and build automated integration tests. Every generated change was reviewed, refined for edge cases, and verified by running automated tests (`npm test`), linting (`npm run lint`), and production builds (`npm run build`).

---

## 9. Specific Development Tasks Completed with Code0

*(Verify and customize these entries in VS Code with Code0 before submitting so they reflect your exact hands-on usage and verification steps.)*

1. **PostgreSQL-to-MongoDB Migration & Schema Design**
   - **How Code0 helped:** Assisted in mapping relational SQL tables (`users`, `companies`, `applications`, `notes`, `resumes`) to Mongoose schemas with references, indexes, and `toJSON` / `toApiResponse` transforms.
   - **Independently verified:** Checked all React frontend pages (`Dashboard`, `KanbanBoard`, `AddApplication`, `ApplicationDetail`, `ResumeEditor`) to confirm field names (`id`, `company_name`, `current_status`, `applied_date`) remained 100% compatible, and verified MongoDB aggregation queries for `/api/stats/summary` and `/api/stats/timeline`.
   - **Final outcome:** Backend runs purely on MongoDB with Mongoose while preserving full frontend compatibility and cascade cleanup on application deletion.

2. **Authorization & Input Validation Hardening**
   - **How Code0 helped:** Helped audit route handlers for missing validation and authorization checks, proposing reusable helpers in `validators.js` and centralized error handling in `errorMiddleware.js`.
   - **Independently verified:** Tested malformed ObjectIds, invalid salary ranges (`salary_min > salary_max`), non-HTTP job URLs, and cross-user note access attempts against the API.
   - **Final outcome:** Eliminated cross-user access gaps on notes and resume linking, and standardized 400/401/404/409 JSON error responses.

3. **Registration Token Bug Fix & Auth Context Resilience**
   - **How Code0 helped:** Highlighted a state bug where `Register.jsx` called `login(data.user, data.token)` even though `/api/auth/register` does not issue a JWT until email verification.
   - **Independently verified:** Inspected `Register.jsx`, `AuthContext.jsx`, and `authMiddleware.js`, confirming `localStorage` no longer stores `"undefined"` as a token and malformed tokens are rejected cleanly.
   - **Final outcome:** Registration transitions cleanly to the email-verification flow without corrupting client auth state.

4. **Automated API & Database Integration Testing**
   - **How Code0 helped:** Helped scaffold integration test cases in `backend/tests/api.test.js` using Node's test runner, `supertest`, and `mongodb-memory-server`.
   - **Independently verified:** Executed `npm test` locally and verified all authentication, CRUD, aggregation stats, cascade deletion, and cross-user isolation assertions pass against a real MongoDB instance.
   - **Final outcome:** Repeatable, zero-config test suite validating core API and database operations.

---

## Known Limitations

- **Email Delivery:** Real verification emails require a valid `RESEND_API_KEY`. When omitted in local development, the verification URL is printed to the backend console instead (or `AUTO_VERIFY_ON_REGISTER=true` can be used for local testing).
- **Resume File Uploads:** Uploading PDF/DOC/DOCX attachments requires Cloudinary credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`); without them, `/api/resumes/upload` returns `503 Service Unavailable`, while the built-in rich-text resume editor and PDF print export remain fully functional.
- **No Automated Frontend E2E UI Tests:** Automated tests currently cover the backend Express + MongoDB API workflows; frontend components are verified via `oxlint` and `vite build`.
