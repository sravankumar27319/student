import express from 'express';
import {
  getJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
} from '../controllers/jobController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public/Authenticated reading
router.get('/', protect, getJobs);
router.get('/:id', protect, getJobById);

// Admin-only management routes
router.post('/', protect, authorize('ADMIN'), createJob);
router.put('/:id', protect, authorize('ADMIN'), updateJob);
router.delete('/:id', protect, authorize('ADMIN'), deleteJob);

export default router;
