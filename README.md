# Student Placement Tracker

A centralized campus placement management platform built with **React**, **Vite**, **Tailwind CSS**, **Node.js / Express**, and **PostgreSQL (Neon)**. Supports **Main Admin** college-wide oversight, **Department Admin** scoped operations (`CSE`, `ECE`, `EEE`, `IT`, `AIML`), **official student roster tracking**, **offline multi-round interview scheduling**, **student interview preparation checklists**, and **automated email + in-app notifications**.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS, React Router v6, Axios, Chart.js (`react-chartjs-2`), Lucide Icons, React Hot Toast
- **Backend:** Node.js (ESM), Express.js, PostgreSQL (`pg` connection pool + transactions), JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `express-rate-limit`, `multer`, `nodemailer`
- **Database:** PostgreSQL (Neon) with idempotent schema initialization in [db.js](file:///c:/Users/win%2010/Desktop/studenttracker/backend/config/db.js)

---

## Role-Based Architecture

| Role | Access Scope | Primary Routes |
| :--- | :--- | :--- |
| **`STUDENT`** | Self-service portal: job discovery, applications, resume, interview schedule, preparation checklists, notifications | `/dashboard`, `/jobs`, `/applications`, `/interviews`, `/interviews/:roundId`, `/profile` |
| **`DEPARTMENT_ADMIN`** | Strictly scoped on the backend (`requireDepartmentScope`) to assigned department (`CSE`, `ECE`, `EEE`, `IT`, `AIML`) | `/department/dashboard`, `/department/students`, `/department/drives`, `/department/interviews` |
| **`MAIN_ADMIN`** | College-wide oversight across all departments, admins, rosters, drives, jobs, and audit logs | `/admin/dashboard`, `/admin/departments`, `/admin/department-admins`, `/admin/roster`, `/admin/students`, `/admin/jobs`, `/admin/applications`, `/admin/interviews` |

---

## Core Features

### Authentication & Security
- **Roll-Number Student Registration (`/register`):** Validates roll number against `department_roster`, verifies selected department (`CSE`, `ECE`, `EEE`, `IT`, `AIML`), prevents duplicate roll numbers, and auto-generates `<rollnumber>@aec.edu.in`. Public registration strictly enforces `STUDENT` role (`403` for admin role attempts).
- **Role-Tabbed Login (`/login`):**
  - **Student:** `Roll Number` + `Department` + `Password`
  - **Department Admin:** `Admin Login ID` + `Department` + `Password` (verified against assigned department)
  - **Main Admin:** `Admin Email` + `Password`
- **Audit Logging:** Sensitive admin actions (department creation, admin provisioning, password resets, drive/round publishing, result updates) are logged in `audit_logs`.

### Official Student Roster & Registration Analytics
- CSV import with required header validation (`roll_number`, `student_name`, `email`, `department`, `graduation_year`, `section`, optional `cgpa`), in-file duplicate detection, preview table, and safe `ON CONFLICT (roll_number) DO UPDATE` upserts (never creates login accounts during import).
- Live registration matching between `department_roster` and `users`, department-wise registration percentage analytics, CSV export, and bulk registration reminder emails.

### Offline Interview Scheduling & Preparation Center
- **Drive & Round Lifecycle:** Drives (`Draft` → `Published` → `In Progress` → `Completed` / `Cancelled`) linked to existing `jobs` without duplicating company/job records; multi-round scheduling (`Coding`, `Aptitude`, `Technical`, `HR`, `Group Discussion`, `Managerial`, custom), round reordering, safe draft deletion, and transactional publishing.
- **Physical-Only Interviews:** All rounds use physical campus venues (`venue`); online meeting links and video session modes are disabled.
- **Candidate Selection & Results:** Select from `Applied`, `Shortlisted`, `Eligible`, or `Manual (All)` pools with backend eligibility and department-scope validation. Per-participant attendance (`Pending`, `Attended`, `Absent`), outcomes (`Pending`, `Passed`, `Failed`, `Shortlisted`, `Selected`, `Rejected`), bulk updates, and controlled result publishing.
- **Student Preparation Center:** Next-interview countdown, round-wise timeline, physical venue, preparation topics, required documents, admin instructions, and database-persisted preparation checklists (`interview_checklist_progress`).

### Email & In-App Notifications
- Responsive HTML email templates (`nodemailer` with SMTP env vars or Ethereal fallback) + navbar notification bell with unread count and mark-read actions.
- Background reminder scheduler (`setInterval` in [reminderScheduler.js](file:///c:/Users/win%2010/Desktop/studenttracker/backend/services/reminderScheduler.js)) with `notification_logs` idempotency keys for 24h / optional 1h reminders, cancellation cleanup, and safe retries.

---

## Project Structure

```text
studenttracker/
├── backend/
│   ├── config/db.js                 # PostgreSQL pool, transactions & idempotent schema
│   ├── controllers/                 # Auth, Admin, DeptAdmin, Roster, Interview, Job, App, Student, Notification
│   ├── middleware/                  # JWT protect, authorize, requireDepartmentScope, multer upload
│   ├── models/                      # User, Job, Application, Department, Roster, Interview, AuditLog
│   ├── routes/                      # Express route modules mounted under /api/*
│   ├── scripts/                     # seed.js, createMainAdmin.js
│   ├── services/                    # emailService.js, notificationService.js, reminderScheduler.js
│   ├── server.js                    # Express app entry + Vercel serverless export
│   └── vercel.json                  # Backend Vercel routing
├── frontend/
│   ├── src/
│   │   ├── components/              # Navbar (with Notification Bell), Sidebar, DeptSidebar, Modals, Tables
│   │   ├── context/AuthContext.jsx  # JWT session & role helpers
│   │   ├── pages/                   # Student, Department Admin, and Main Admin pages
│   │   ├── routes/ProtectedRoute.jsx
│   │   └── services/api.js          # Axios client (uses VITE_API_URL in prod, /api in dev)
│   ├── vercel.json                  # Frontend SPA rewrite config
│   └── vite.config.js               # Local proxy (/api & /uploads -> localhost:5000)
└── package.json                     # Root workspace scripts
```

---

## Environment Variables

Create `backend/.env` based on [backend/.env.example](file:///c:/Users/win%2010/Desktop/studenttracker/backend/.env.example):

```env
PORT=5000
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development

# Optional SMTP (leave SMTP_USER/SMTP_PASS empty for Ethereal dev mode)
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM="Placement Portal <placements@university.edu>"
```

For production frontend builds on Vercel, set:
```env
VITE_API_URL=https://<your-backend-vercel-domain>.vercel.app
```

---

## Local Setup & Running

```bash
# 1. Install dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. (Optional) Seed demo data or create an initial Main Admin securely
npm run seed
npm --prefix backend run create-admin -- main@university.edu "StrongPass@123" "Main Admin"

# 3. Start backend (http://localhost:5000) and frontend (http://localhost:5173)
npm run dev:backend
npm run dev:frontend
```

- **Frontend:** http://localhost:5173
- **Backend Health:** http://localhost:5000/api/health

---

## Seeded Demo Accounts (`npm run seed`)

| Role | Identifier | Department | Password |
| :--- | :--- | :--- | :--- |
| **Main Admin** | `admin@university.edu` | College-wide | `Admin@123` |
| **Dept Admin (CSE)** | `cse.admin@university.edu` | `CSE` | `DeptAdmin@123` |
| **Student** | Roll `CS-2022-042` | `CSE` | `Student@123` |

---

## Vercel Deployment (Split Frontend & Backend)

1. **Backend Project:** Set Root Directory to `backend`, configure `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL` (your frontend Vercel URL), and `NODE_ENV=production`.
2. **Frontend Project:** Set Root Directory to `frontend` (`Vite` preset), configure `VITE_API_URL` (your backend Vercel URL, without trailing `/api`), and redeploy.

---

## CI/CD & Docker

This project includes GitHub Actions CI workflows and production Dockerfiles:
- **CI Pipeline:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (Node.js 20 dependency caching, syntax/lint/test/build checks, Docker Compose validation)
- **Docker Build:** [`.github/workflows/docker-build.yml`](.github/workflows/docker-build.yml) (Buildx multi-stage builds for `backend/Dockerfile` and `frontend/Dockerfile` with commit SHA tagging)
- **Local Container Stack:** [`docker-compose.yml`](docker-compose.yml)

See [docs/CI_CD.md](docs/CI_CD.md) for architecture details, triggers, secrets configuration, monitoring, and troubleshooting.
