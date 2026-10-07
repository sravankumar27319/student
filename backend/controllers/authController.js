import { User } from '../models/User.js';
import { generateToken } from '../utils/generateToken.js';
import { emailService } from '../services/emailService.js';

export const register = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = 'STUDENT',
      phone,
      college,
      department,
      rollNumber,
      graduationYear,
      cgpa,
      skills,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email and password are required',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email address already exists',
      });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      password,
      role: role === 'ADMIN' ? 'ADMIN' : 'STUDENT',
      phone: phone || '',
      college: college || '',
      department: department || '',
      rollNumber: rollNumber || '',
      graduationYear: graduationYear ? Number(graduationYear) : null,
      cgpa: cgpa !== undefined ? Number(cgpa) : 0,
      skills: Array.isArray(skills)
        ? skills
        : typeof skills === 'string' && skills
        ? skills.split(',').map((s) => s.trim())
        : [],
    });

    const token = generateToken(user._id, user.role);

    // Trigger welcome email asynchronously
    emailService.sendWelcomeEmail(user);

    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      college: user.college,
      department: user.department,
      rollNumber: user.rollNumber,
      graduationYear: user.graduationYear,
      cgpa: user.cgpa,
      skills: user.skills,
      resume: user.resume,
    };

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: userResponse,
    });
  } catch (error) {
    console.error('[Register Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error during registration',
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = generateToken(user._id, user.role);

    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      college: user.college,
      department: user.department,
      rollNumber: user.rollNumber,
      graduationYear: user.graduationYear,
      cgpa: user.cgpa,
      skills: user.skills,
      resume: user.resume,
    };

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: userResponse,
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

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error('[GetMe Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching user profile',
    });
  }
};
