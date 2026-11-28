import express from 'express';
import {
  getDashboardStats,
  getDrives,
  createDriveWithRounds,
  updateDriveStatus,
  addRoundToDrive,
  reorderDriveRounds,
  deleteRound,
  updateRound,
  publishRound,
  cancelRound,
  getCandidatePool,
  getRoundParticipants,
  assignParticipants,
  removeParticipant,
  updateParticipantResult,
  bulkUpdateResults,
  publishRoundResults,
  getMyInterviews,
  getMyInterviewDetail,
  updateMyChecklist,
} from '../controllers/interviewController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize, requireDepartmentScope } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

// Student-only routes
router.get('/my', authorize('STUDENT'), getMyInterviews);
router.get('/my/:roundId', authorize('STUDENT'), getMyInterviewDetail);
router.put('/my/:roundId/checklist', authorize('STUDENT'), updateMyChecklist);

// Admin routes (MAIN_ADMIN college-wide; DEPARTMENT_ADMIN scoped to own department)
router.get('/stats', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, getDashboardStats);
router.get('/drives', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, getDrives);
router.post('/drives', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, createDriveWithRounds);
router.patch('/drives/:driveId/status', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, updateDriveStatus);
router.post('/drives/:driveId/rounds', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, addRoundToDrive);
router.put('/drives/:driveId/rounds/reorder', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, reorderDriveRounds);

router.put('/rounds/:roundId', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, updateRound);
router.delete('/rounds/:roundId', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, deleteRound);
router.post('/rounds/:roundId/publish', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, publishRound);
router.post('/rounds/:roundId/cancel', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, cancelRound);
router.post('/rounds/:roundId/publish-results', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, publishRoundResults);
router.put('/rounds/:roundId/results/bulk', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, bulkUpdateResults);

router.get('/jobs/:jobId/candidates', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, getCandidatePool);
router.get('/rounds/:roundId/participants', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, getRoundParticipants);
router.post('/rounds/:roundId/participants', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, assignParticipants);
router.delete('/participants/:participantId', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, removeParticipant);
router.put('/participants/:participantId/result', authorize('MAIN_ADMIN', 'DEPARTMENT_ADMIN'), requireDepartmentScope, updateParticipantResult);

export default router;
