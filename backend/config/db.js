import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL;

if (!connectionString) {
  throw new Error('[PostgreSQL] DATABASE_URL environment variable is required.');
}

export const pool = new pg.Pool({
  connectionString,
  ssl: {
    rejectUnauthorized: false,
  },
  max: process.env.VERCEL ? 5 : 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL] Unexpected pool error on idle client:', err);
});

export const query = (text, params) => pool.query(text, params);

export const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const initTables = async () => {
  const schemaSql = `
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    CREATE TABLE IF NOT EXISTS departments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) UNIQUE NOT NULL,
      code VARCHAR(50) UNIQUE NOT NULL,
      description TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS department_roster (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      roll_number VARCHAR(100) UNIQUE NOT NULL,
      student_name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      department VARCHAR(255) NOT NULL,
      department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
      graduation_year INTEGER NOT NULL,
      section VARCHAR(50) DEFAULT '',
      cgpa NUMERIC(4, 2),
      added_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_roster_dept ON department_roster(department);
    CREATE INDEX IF NOT EXISTS idx_roster_dept_id ON department_roster(department_id);
    CREATE INDEX IF NOT EXISTS idx_roster_roll ON department_roster(LOWER(roll_number));

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(50) DEFAULT 'STUDENT',
      phone VARCHAR(100) DEFAULT '',
      college VARCHAR(255) DEFAULT '',
      department VARCHAR(255) DEFAULT '',
      department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
      roll_number VARCHAR(100) DEFAULT '',
      graduation_year INTEGER,
      cgpa NUMERIC(4, 2) DEFAULT 0.0,
      skills JSONB DEFAULT '[]'::jsonb,
      resume JSONB DEFAULT '{}'::jsonb,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- Idempotent migrations for existing users table
    ALTER TABLE users ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES departments(id) ON DELETE SET NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

    -- Migrate legacy ADMIN role to MAIN_ADMIN
    UPDATE users SET role = 'MAIN_ADMIN' WHERE role = 'ADMIN';

    CREATE TABLE IF NOT EXISTS audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
      actor_role VARCHAR(50) NOT NULL,
      action VARCHAR(100) NOT NULL,
      target_type VARCHAR(100) NOT NULL,
      target_id VARCHAR(255) DEFAULT '',
      department VARCHAR(255) DEFAULT '',
      details JSONB DEFAULT '{}'::jsonb,
      ip_address VARCHAR(100) DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title VARCHAR(255) NOT NULL,
      company VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      location VARCHAR(255) NOT NULL,
      employment_type VARCHAR(100) DEFAULT 'Full-time',
      skills JSONB DEFAULT '[]'::jsonb,
      eligibility JSONB DEFAULT '{"minCgpa": 0, "departments": []}'::jsonb,
      salary VARCHAR(255) NOT NULL,
      deadline TIMESTAMPTZ NOT NULL,
      status VARCHAR(50) DEFAULT 'OPEN',
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS applications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      resume JSONB NOT NULL,
      status VARCHAR(50) DEFAULT 'Applied',
      status_history JSONB DEFAULT '[]'::jsonb,
      applied_at TIMESTAMPTZ DEFAULT NOW(),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT unique_student_job UNIQUE (student_id, job_id)
    );

    CREATE TABLE IF NOT EXISTS interview_drives (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      job_id UUID UNIQUE NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      title VARCHAR(255) NOT NULL,
      description TEXT DEFAULT '',
      department VARCHAR(255) DEFAULT '',
      target_departments JSONB DEFAULT '[]'::jsonb,
      graduation_year INTEGER,
      status VARCHAR(50) DEFAULT 'Draft',
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE interview_drives ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
    ALTER TABLE interview_drives ADD COLUMN IF NOT EXISTS target_departments JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE interview_drives ADD COLUMN IF NOT EXISTS graduation_year INTEGER;
    ALTER TABLE interview_drives ALTER COLUMN status SET DEFAULT 'Draft';
    UPDATE interview_drives SET status = 'Published' WHERE status = 'Active';

    CREATE TABLE IF NOT EXISTS interview_rounds (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      drive_id UUID NOT NULL REFERENCES interview_drives(id) ON DELETE CASCADE,
      job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      round_number INTEGER NOT NULL,
      round_name VARCHAR(255) NOT NULL,
      round_type VARCHAR(100) NOT NULL,
      scheduled_at TIMESTAMPTZ NOT NULL,
      duration_minutes INTEGER DEFAULT 60,
      mode VARCHAR(50) NOT NULL DEFAULT 'Online',
      meeting_link TEXT DEFAULT '',
      venue TEXT DEFAULT '',
      prep_topics JSONB DEFAULT '[]'::jsonb,
      prep_checklist JSONB DEFAULT '[]'::jsonb,
      instructions TEXT DEFAULT '',
      required_documents JSONB DEFAULT '[]'::jsonb,
      schedule_status VARCHAR(50) DEFAULT 'Draft',
      results_published BOOLEAN DEFAULT false,
      reminder_settings JSONB DEFAULT '{"remindOnPublish": true, "remind24h": true, "remind1h": false}'::jsonb,
      published_at TIMESTAMPTZ,
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT unique_drive_round_number UNIQUE (drive_id, round_number)
    );

    ALTER TABLE interview_rounds ADD COLUMN IF NOT EXISTS prep_checklist JSONB DEFAULT '[]'::jsonb;
    ALTER TABLE interview_rounds ADD COLUMN IF NOT EXISTS reminder_settings JSONB DEFAULT '{"remindOnPublish": true, "remind24h": true, "remind1h": false}'::jsonb;

    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type VARCHAR(100) NOT NULL,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      link VARCHAR(255) DEFAULT '/interviews',
      is_read BOOLEAN DEFAULT false,
      metadata JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS notification_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      idempotency_key VARCHAR(255) UNIQUE NOT NULL,
      round_id UUID REFERENCES interview_rounds(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel VARCHAR(50) DEFAULT 'EMAIL',
      trigger_type VARCHAR(100) NOT NULL,
      recipient_email VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      payload JSONB DEFAULT '{}'::jsonb,
      status VARCHAR(50) DEFAULT 'PENDING',
      attempts INTEGER DEFAULT 0,
      max_attempts INTEGER DEFAULT 3,
      last_error TEXT DEFAULT '',
      scheduled_for TIMESTAMPTZ DEFAULT NOW(),
      sent_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notif_logs_status ON notification_logs(status, scheduled_for);

    CREATE TABLE IF NOT EXISTS interview_checklist_progress (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      round_id UUID NOT NULL REFERENCES interview_rounds(id) ON DELETE CASCADE,
      student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      completed_items JSONB DEFAULT '[]'::jsonb,
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT unique_checklist_round_student UNIQUE (round_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS interview_participants (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      round_id UUID NOT NULL REFERENCES interview_rounds(id) ON DELETE CASCADE,
      drive_id UUID NOT NULL REFERENCES interview_drives(id) ON DELETE CASCADE,
      student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
      attendance_status VARCHAR(50) DEFAULT 'Pending',
      result_status VARCHAR(50) DEFAULT 'Pending',
      remarks TEXT DEFAULT '',
      result_history JSONB DEFAULT '[]'::jsonb,
      assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT unique_round_student UNIQUE (round_id, student_id)
    );

    ALTER TABLE interview_participants ADD COLUMN IF NOT EXISTS attendance_status VARCHAR(50) DEFAULT 'Pending';
    UPDATE interview_rounds SET schedule_status = 'Scheduled' WHERE schedule_status IN ('Published', 'Updated');

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_dept ON users(department);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_unique_student_roll ON users(LOWER(TRIM(roll_number))) WHERE role = 'STUDENT' AND roll_number != '';

    -- Ensure existing interview rounds are offline/physical only (safe non-destructive migration)
    UPDATE interview_rounds SET mode = 'Offline', meeting_link = '' WHERE mode != 'Offline' OR meeting_link != '';
    ALTER TABLE interview_rounds ALTER COLUMN mode SET DEFAULT 'Offline';
    CREATE INDEX IF NOT EXISTS idx_jobs_status_deadline ON jobs(status, deadline);
    CREATE INDEX IF NOT EXISTS idx_apps_student ON applications(student_id);
    CREATE INDEX IF NOT EXISTS idx_apps_job ON applications(job_id);
    CREATE INDEX IF NOT EXISTS idx_rounds_drive ON interview_rounds(drive_id);
    CREATE INDEX IF NOT EXISTS idx_rounds_scheduled ON interview_rounds(scheduled_at);
    CREATE INDEX IF NOT EXISTS idx_participants_round ON interview_participants(round_id);
    CREATE INDEX IF NOT EXISTS idx_participants_student ON interview_participants(student_id);
    CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `;

  await pool.query(schemaSql);

  // Seed default departments idempotently
  const defaultDepartments = [
    ['Computer Science', 'CSE', 'Department of Computer Science and Engineering'],
    ['Information Technology', 'IT', 'Department of Information Technology'],
    ['Electronics & Communication', 'ECE', 'Department of Electronics and Communication Engineering'],
    ['Artificial Intelligence & Machine Learning', 'AIML', 'Department of AI & Machine Learning'],
    ['Data Science', 'DS', 'Department of Data Science and AI'],
    ['Mechanical Engineering', 'ME', 'Department of Mechanical Engineering'],
    ['Electrical Engineering', 'EEE', 'Department of Electrical and Electronics Engineering'],
  ];

  for (const [name, code, description] of defaultDepartments) {
    await pool.query(
      `INSERT INTO departments (name, code, description)
       VALUES ($1, $2, $3)
       ON CONFLICT (name) DO UPDATE SET code = EXCLUDED.code`,
      [name, code, description]
    );
  }

  // Backfill department_id on existing users where department matches
  await pool.query(`
    UPDATE users u
    SET department_id = d.id
    FROM departments d
    WHERE u.department_id IS NULL
      AND LOWER(TRIM(u.department)) = LOWER(TRIM(d.name))
  `);
};

let tablesInitialized = false;

export const connectDB = async () => {
  if (tablesInitialized) return;
  try {
    const client = await pool.connect();
    const res = await client.query('SELECT NOW()');
    client.release();
    console.log(`[PostgreSQL] Connected successfully to Neon DB at: ${res.rows[0].now}`);
    await initTables();
    tablesInitialized = true;
    console.log('[PostgreSQL] Database tables and indexes verified/created successfully.');
  } catch (error) {
    console.error(`[PostgreSQL] Connection error: ${error.message}`);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
    throw error;
  }
};
