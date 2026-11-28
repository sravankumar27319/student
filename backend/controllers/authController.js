import { query } from '../config/db.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { generateToken } from '../utils/generateToken.js';
import { emailService } from '../services/emailService.js';

const ROLL_REGEX = /^[A-Za-z0-9_-]{3,50}$/;

function buildUserResponse(user, departmentCode = '') {
  return {
    _id: user._id,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    college: user.college,
    department: user.department,
    departmentId: user.departmentId,
    departmentCode,
    rollNumber: user.rollNumber,
    graduationYear: user.graduationYear,
    cgpa: user.cgpa,
    skills: user.skills,
    resume: user.resume,
  };
}

export const register = async (req, res) => {
  try {
    const {
      name,
      password,
      confirmPassword,
      role,
      phone,
      college,
      department,
      rollNumber,
      graduationYear,
      cgpa,
      skills,
    } = req.body;

    // Prevent privilege escalation: public registration is strictly for STUDENT accounts
    if (role && role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be created through public registration',
      });
    }

    if (!rollNumber || !name || !department || !password) {
      return res.status(400).json({
        success: false,
        message: 'Roll number, student name, department, and password are required',
      });
    }

    const cleanRoll = String(rollNumber).trim().toUpperCase();
    if (!ROLL_REGEX.test(cleanRoll)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid roll number format (use 3-50 alphanumeric characters, hyphens, or underscores)',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password and confirm password do not match',
      });
    }

    const matchedDept = await Department.findByNameOrCode(department);
    if (!matchedDept) {
      return res.status(400).json({
        success: false,
        message: `Invalid department '${department}'. Choose CSE, ECE, EEE, IT, or AIML.`,
      });
    }

    // Verify roll number exists in official department_roster and matches selected department
    const rosterRes = await query(
      'SELECT * FROM department_roster WHERE LOWER(TRIM(roll_number)) = LOWER(TRIM($1)) LIMIT 1',
      [cleanRoll]
    );
    if (rosterRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Roll number '${cleanRoll}' was not found in the official department student roster. Contact your Department Admin.`,
      });
    }

    const rosterEntry = rosterRes.rows[0];
    if (rosterEntry.department.toLowerCase().trim() !== matchedDept.name.toLowerCase().trim()) {
      return res.status(400).json({
        success: false,
        message: `Selected department (${matchedDept.code}) does not match your official roster department (${rosterEntry.department}).`,
      });
    }

    // Auto-generate official college email from roll number
    const generatedEmail = `${cleanRoll.toLowerCase()}@aec.edu.in`;

    // Prevent duplicate registration by roll number or email
    const existingByRoll = await User.findOne({ rollNumber: cleanRoll, role: 'STUDENT' });
    if (existingByRoll) {
      return res.status(400).json({
        success: false,
        message: `A student account with roll number '${cleanRoll}' already exists.`,
      });
    }

    const existingByEmail = await User.findOne({ email: generatedEmail });
    if (existingByEmail) {
      return res.status(400).json({
        success: false,
        message: `An account with email '${generatedEmail}' already exists.`,
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: generatedEmail,
      password,
      role: 'STUDENT',
      phone: phone || '',
      college: college || 'Aditya Engineering College',
      department: matchedDept.name,
      departmentId: matchedDept.id,
      rollNumber: cleanRoll,
      graduationYear: graduationYear ? Number(graduationYear) : (rosterEntry.graduation_year || 2027),
      cgpa: cgpa !== undefined && cgpa !== '' ? Number(cgpa) : Number(rosterEntry.cgpa || 0),
      skills: Array.isArray(skills)
        ? skills
        : typeof skills === 'string' && skills
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [],
    });

    const token = generateToken(user._id, user.role);
    emailService.sendWelcomeEmail(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: buildUserResponse(user, matchedDept.code),
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'A student with this roll number or email is already registered.',
      });
    }
    console.error('[Register Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during registration',
    });
  }
};

export const login = async (req, res) => {
  try {
    const { loginType, rollNumber, email, department, password } = req.body;

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required',
      });
    }

    // 1. Student Login: Roll Number + Department + Password
    if (loginType === 'STUDENT' || (rollNumber && !email)) {
      if (!rollNumber || !department) {
        return res.status(400).json({
          success: false,
          message: 'Roll number, department, and password are required for student login',
        });
      }

      const matchedDept = await Department.findByNameOrCode(department);
      if (!matchedDept) {
        return res.status(400).json({
          success: false,
          message: `Invalid department '${department}'`,
        });
      }

      const user = await User.findOne({ rollNumber: String(rollNumber).trim(), role: 'STUDENT' }).select('+password');
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid roll number or password',
        });
      }

      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Invalid roll number or password',
        });
      }

      if (user.isActive === false) {
        return res.status(403).json({
          success: false,
          message: 'Your account has been deactivated. Contact the administrator.',
        });
      }

      if (user.department.toLowerCase().trim() !== matchedDept.name.toLowerCase().trim()) {
        return res.status(401).json({
          success: false,
          message: `Selected department (${matchedDept.code}) does not match your registered department.`,
        });
      }

      const token = generateToken(user._id, user.role);
      return res.status(200).json({
        success: true,
        message: 'Login successful',
        token,
        user: buildUserResponse(user, matchedDept.code),
      });
    }

    // 2. Department Admin Login: Admin Login ID (email) + Department + Password
    if (loginType === 'DEPARTMENT_ADMIN') {
      if (!email || !department) {
        return res.status(400).json({
          success: false,
          message: 'Admin Login ID, department, and password are required',
        });
      }

      const matchedDept = await Department.findByNameOrCode(department);
      if (!matchedDept) {
        return res.status(400).json({
          success: false,
          message: `Invalid department '${department}'`,
        });
      }

      const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
      if (!user || user.role !== 'DEPARTMENT_ADMIN') {
        return res.status(401).json({
          success: false,
          message: 'Invalid Department Admin credentials',
        });
      }

      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: 'Invalid Department Admin credentials',
        });
      }

      if (user.isActive === false) {
        return res.status(403).json({
          success: false,
          message: 'Your account has been deactivated. Contact the Main Administrator.',
        });
      }

      if (user.department.toLowerCase().trim() !== matchedDept.name.toLowerCase().trim()) {
        return res.status(403).json({
          success: false,
          message: `Access denied: Your account is not assigned to ${matchedDept.code} (${matchedDept.name}).`,
        });
      }

      const token = generateToken(user._id, user.role);
      return res.status(200).json({
        success: true,
        message: 'Login successful',
        token,
        user: buildUserResponse(user, matchedDept.code),
      });
    }

    // 3. Main Admin / Email Login
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide login credentials',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (loginType === 'MAIN_ADMIN' && user.role !== 'MAIN_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'This account is not a Main Admin account',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact the Main Administrator.',
      });
    }

    const dept = user.department ? await Department.findByNameOrCode(user.department) : null;
    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: buildUserResponse(user, dept?.code || ''),
    });
  } catch (error) {
    console.error('[Login Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during login',
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }
    const dept = user.department ? await Department.findByNameOrCode(user.department) : null;
    return res.status(200).json({
      success: true,
      user: buildUserResponse(user, dept?.code || ''),
    });
  } catch (error) {
    console.error('[GetMe Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching user profile',
    });
  }
};

export const getPublicDepartments = async (req, res) => {
  try {
    const departments = await Department.findAll();
    return res.status(200).json({
      success: true,
      data: departments.map((d) => ({ id: d.id, name: d.name, code: d.code })),
    });
  } catch (error) {
    console.error('[GetPublicDepartments Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load departments',
    });
  }
};
