import express from 'express';
import {
  getProfile,
  updateProfile,
  uploadResumeFile,
  getResumeFile,
} from '../controllers/studentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { uploadResume } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.get('/profile', protect, getProfile);
router.put('/profile', protect, authorize('STUDENT', 'MAIN_ADMIN'), updateProfile);
router.post(
  '/resume',
  protect,
  authorize('STUDENT'),
  uploadResume.single('resume'),
  uploadResumeFile
);
router.get('/resume/:filename', getResumeFile);

export default router;
