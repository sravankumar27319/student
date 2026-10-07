# Student Placement Tracker

A centralized web platform for student registration, resume management, job discovery, application tracking, and campus placement administration.

## 🚀 Tech Stack

- **Frontend**: React.js, Vite, Tailwind CSS, Axios, React Router v6, React Hot Toast, Lucide Icons
- **Backend**: Node.js, Express.js, JWT, bcrypt.js, Multer, Nodemailer
- **Database**: MongoDB (Mongoose)

## 📌 Features

### For Students
- Register and login with secure JWT authentication
- Manage academic profile (Department, Roll Number, CGPA, Graduation Year, Skills)
- Upload, preview, and replace resume (PDF, DOC, DOCX up to 5MB)
- Search and filter jobs by department, employment type, location, package, and skills
- Live eligibility indicator based on CGPA and department criteria
- Submit job applications with one click
- Track application status progression (`Applied` ➔ `Under Review` ➔ `Shortlisted` ➔ `Interview` ➔ `Selected` / `Rejected`) with full timestamped history timeline
- Automated email alerts on registration, application submission, and status updates

### For Placement Administrators
- Executive overview dashboard with application funnel stats, department breakdowns, and recent applications
- Complete Job CRUD (Post, edit, close/reopen, delete jobs)
- Candidate management directory with multi-criteria filtering and student profile drilldown
- Application review table with direct resume access and status updates with remarks

## 🛠️ Quick Start

### 1. Prerequisites
- Node.js (v18+)
- MongoDB (running locally or MongoDB Atlas URI)

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Seed sample demo users, jobs and applications:
npm run seed
# Start backend server:
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and backend API runs on `http://localhost:5000`.

## 🔑 Demo Credentials

- **Admin**: `admin@university.edu` / `Admin@123`
- **Student (Alex)**: `alex@university.edu` / `Student@123`
- **Student (Priya)**: `priya@university.edu` / `Student@123`
