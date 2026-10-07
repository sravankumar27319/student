import express from 'express';
import {
  applyForJob,
  getMyApplications,
  getApplicationById,
  getAllApplications,
  updateApplicationStatus,
} from '../controllers/applicationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Student-specific application routes
router.post('/', protect, authorize('STUDENT'), applyForJob);
router.get('/my', protect, authorize('STUDENT'), getMyApplications);
router.get('/:id', protect, getApplicationById);

// Admin-specific application routes
router.get('/', protect, authorize('ADMIN'), getAllApplications);
router.put('/:id/status', protect, authorize('ADMIN'), updateApplicationStatus);

export default router;
