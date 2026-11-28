import express from 'express';
import {
  getDepartmentStats,
  getDepartmentStudents,
  getDepartmentDrives,
  getDepartmentInterviews,
} from '../controllers/departmentAdminController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize, requireDepartmentScope } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);
router.use(authorize('DEPARTMENT_ADMIN'));
router.use(requireDepartmentScope);

router.get('/stats', getDepartmentStats);
router.get('/students', getDepartmentStudents);
router.get('/drives', getDepartmentDrives);
router.get('/interviews', getDepartmentInterviews);

export default router;
