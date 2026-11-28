import express from 'express';
import {
  getAdminStats,
  getAdminStudents,
  getDepartments,
  createDepartment,
  updateDepartment,
  getDepartmentAdmins,
  createDepartmentAdmin,
  updateDepartmentAdmin,
  toggleDepartmentAdminStatus,
  resetDepartmentAdminPassword,
  getDepartmentAdminActivity,
  getAuditLogs,
} from '../controllers/adminController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);
router.use(authorize('MAIN_ADMIN'));

router.get('/stats', getAdminStats);
router.get('/students', getAdminStudents);

router.get('/departments', getDepartments);
router.post('/departments', createDepartment);
router.put('/departments/:id', updateDepartment);

router.get('/department-admins', getDepartmentAdmins);
router.post('/department-admins', createDepartmentAdmin);
router.put('/department-admins/:id', updateDepartmentAdmin);
router.patch('/department-admins/:id/status', toggleDepartmentAdminStatus);
router.post('/department-admins/:id/reset-password', resetDepartmentAdminPassword);
router.get('/department-admins/:id/activity', getDepartmentAdminActivity);

router.get('/audit-logs', getAuditLogs);

export default router;
