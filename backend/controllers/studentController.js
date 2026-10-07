import { User } from '../models/User.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const getProfile = async (req, res) => {
  try {
    const student = await User.findById(req.user._id);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: student,
    });
  } catch (error) {
    console.error('[GetProfile Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching student profile',
    });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const {
      name,
      phone,
      college,
      department,
      rollNumber,
      graduationYear,
      cgpa,
      skills,
    } = req.body;

    const student = await User.findById(req.user._id);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found',
      });
    }

    if (name !== undefined) student.name = name;
    if (phone !== undefined) student.phone = phone;
    if (college !== undefined) student.college = college;
    if (department !== undefined) student.department = department;
    if (rollNumber !== undefined) student.rollNumber = rollNumber;
    if (graduationYear !== undefined) student.graduationYear = graduationYear ? Number(graduationYear) : null;
    if (cgpa !== undefined) student.cgpa = Number(cgpa);
    if (skills !== undefined) {
      student.skills = Array.isArray(skills)
        ? skills
        : typeof skills === 'string'
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    }

    await student.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: student,
    });
  } catch (error) {
    console.error('[UpdateProfile Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error updating student profile',
    });
  }
};

export const uploadResumeFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded or file was rejected',
      });
    }

    const student = await User.findById(req.user._id);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found',
      });
    }

    // Optional: remove old resume file if exists
    if (student.resume && student.resume.filename) {
      const oldFilePath = path.join(__dirname, '..', 'uploads', student.resume.filename);
      if (fs.existsSync(oldFilePath)) {
        try {
          fs.unlinkSync(oldFilePath);
        } catch (e) {
          console.warn('[Resume Delete Old File Warning]:', e.message);
        }
      }
    }

    const resumeUrl = `/api/students/resume/${req.file.filename}`;

    student.resume = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      url: resumeUrl,
      size: req.file.size,
      mimeType: req.file.mimetype,
      uploadedAt: new Date(),
    };

    await student.save();

    return res.status(200).json({
      success: true,
      message: 'Resume uploaded successfully',
      resume: student.resume,
    });
  } catch (error) {
    console.error('[UploadResume Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error uploading resume',
    });
  }
};

export const getResumeFile = async (req, res) => {
  try {
    const { filename } = req.params;

    // Security check on filename
    const safeFilename = path.basename(filename);
    const filePath = path.join(__dirname, '..', 'uploads', safeFilename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Resume file not found',
      });
    }

    return res.sendFile(filePath);
  } catch (error) {
    console.error('[GetResumeFile Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Error retrieving resume file',
    });
  }
};
