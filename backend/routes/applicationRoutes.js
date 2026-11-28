import express from 'express';
import {
  applyForJob,
  getMyApplications,
  getApplicationById,
  getAllApplications,
  updateApplicationStatus,
} from '../controllers/applicationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize, requireDepartmentScope } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Student-specific application routes
router.post('/', protect, authorize('STUDENT'), applyForJob);
router.get('/my', protect, authorize('STUDENT'), getMyApplications);
router.get('/:id', protect, getApplicationById);

// Admin-specific application routes (MAIN_ADMIN: all; DEPARTMENT_ADMIN: scoped to own department)
router.get('/', protect, authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, getAllApplications);
router.put('/:id/status', protect, authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, updateApplicationStatus);

export default router;
