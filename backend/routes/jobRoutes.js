import express from 'express';
import {
  getJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
} from '../controllers/jobController.js';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public/Authenticated reading (allows public browsing, enriches data if token is provided)
router.get('/', optionalProtect, getJobs);
router.get('/:id', optionalProtect, getJobById);

// Admin-only management routes
router.post('/', protect, authorize('ADMIN'), createJob);
router.put('/:id', protect, authorize('ADMIN'), updateJob);
router.delete('/:id', protect, authorize('ADMIN'), deleteJob);

export default router;
