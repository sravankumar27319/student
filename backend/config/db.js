import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  'postgresql://neondb_owner:npg_n9KQwxRV0Cac@ep-super-boat-b537p6nq-pooler.c-7.us-east-2.aws.neon.tech/neondb?sslmode=require';

export const pool = new pg.Pool({
  connectionString,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL] Unexpected pool error on idle client:', err);
});

export const query = (text, params) => pool.query(text, params);

export const initTables = async () => {
  const schemaSql = `
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(50) DEFAULT 'STUDENT',
      phone VARCHAR(100) DEFAULT '',
      college VARCHAR(255) DEFAULT '',
      department VARCHAR(255) DEFAULT '',
      roll_number VARCHAR(100) DEFAULT '',
      graduation_year INTEGER,
      cgpa NUMERIC(4, 2) DEFAULT 0.0,
      skills JSONB DEFAULT '[]'::jsonb,
      resume JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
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

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_jobs_status_deadline ON jobs(status, deadline);
    CREATE INDEX IF NOT EXISTS idx_apps_student ON applications(student_id);
    CREATE INDEX IF NOT EXISTS idx_apps_job ON applications(job_id);
  `;

  await pool.query(schemaSql);
};

export const connectDB = async () => {
  try {
    const client = await pool.connect();
    const res = await client.query('SELECT NOW()');
    client.release();
    console.log(`[PostgreSQL] Connected successfully to Neon DB at: ${res.rows[0].now}`);
    await initTables();
    console.log('[PostgreSQL] Database tables and indexes verified/created successfully.');
  } catch (error) {
    console.error(`[PostgreSQL] Connection error: ${error.message}`);
    process.exit(1);
  }
};
