import express from 'express';
import {
  getSampleCsv,
  getRosterList,
  getRosterStats,
  previewRosterImport,
  importRoster,
  exportRosterCsv,
  sendRegistrationReminders,
} from '../controllers/rosterController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize, requireDepartmentScope } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);
router.use(authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'));
router.use(requireDepartmentScope);

router.get('/sample-csv', getSampleCsv);
router.get('/stats', getRosterStats);
router.get('/export', exportRosterCsv);
router.get('/', getRosterList);
router.post('/preview', previewRosterImport);
router.post('/import', importRoster);
router.post('/remind', sendRegistrationReminders);

export default router;
