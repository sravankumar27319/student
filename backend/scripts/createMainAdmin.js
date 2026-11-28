import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, pool } from '../config/db.js';
import { User } from '../models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const createMainAdmin = async () => {
  const email = (process.env.MAIN_ADMIN_EMAIL || process.argv[2] || '').toLowerCase().trim();
  const password = process.env.MAIN_ADMIN_PASSWORD || process.argv[3] || '';
  const name = process.env.MAIN_ADMIN_NAME || process.argv[4] || 'Main Placement Administrator';

  if (!email || !password || password.length < 6) {
    console.error(
      'Usage: node scripts/createMainAdmin.js <email> <password(min 6 chars)> [name]\n' +
      'Or set MAIN_ADMIN_EMAIL, MAIN_ADMIN_PASSWORD, MAIN_ADMIN_NAME environment variables.'
    );
    process.exit(1);
  }

  try {
    await connectDB();
    const existing = await User.findOne({ email });
    if (existing) {
      console.error(`[CreateMainAdmin] A user with email ${email} already exists (role: ${existing.role}).`);
      process.exit(1);
    }

    const admin = await User.create({
      name,
      email,
      password,
      role: 'MAIN_ADMIN',
      college: 'University Placement Cell',
      department: 'Placement & Career Development Cell',
      isActive: true,
    });

    console.log(`[CreateMainAdmin] Successfully created MAIN_ADMIN: ${admin.email} (id: ${admin.id})`);
  } catch (err) {
    console.error('[CreateMainAdmin Error]:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
};

createMainAdmin();
