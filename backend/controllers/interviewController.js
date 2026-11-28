import { query } from '../config/db.js';
import { Job } from '../models/Job.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  Interview,
  ALLOWED_DRIVE_STATUSES,
  DRIVE_TRANSITIONS,
  ALLOWED_SCHEDULE_STATUSES,
  ALLOWED_ATTENDANCE_STATUSES,
  ALLOWED_RESULT_STATUSES,
  checkStudentEligibility,
} from '../models/Interview.js';
import { dispatchInterviewNotification } from '../services/notificationService.js';

function isJobEligibleForDept(eligibility, driveDept, departmentScope) {
  if (!departmentScope) return true;
  if (driveDept && driveDept.toLowerCase() === departmentScope.toLowerCase()) return true;
  const depts = Array.isArray(eligibility?.departments) ? eligibility.departments : [];
  if (depts.length === 0 || depts.includes('All')) return true;
  return depts.some((d) => d.toLowerCase() === departmentScope.toLowerCase());
}

function parseArrayField(val) {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function parseChecklistField(val) {
  if (!val) return [];
  const rawList = Array.isArray(val)
    ? val
    : typeof val === 'string'
    ? val.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean)
    : [];
  return rawList.map((item, idx) => {
    if (typeof item === 'object' && item !== null && item.title) {
      return {
        id: item.id || `item-${idx + 1}`,
        title: String(item.title).trim(),
      };
    }
    return {
      id: `item-${idx + 1}`,
      title: String(item).trim(),
    };
  });
}

export const getDashboardStats = async (req, res) => {
  try {
    const stats = await Interview.getDashboardStats({
      departmentScope: req.departmentScope || null,
    });
    return res.status(200).json({ success: true, data: stats });
  } catch (error) {
    console.error('[GetInterviewDashboardStats Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load interview statistics',
    });
  }
};

export const getDrives = async (req, res) => {
  try {
    const { search, department, graduationYear, status, roundType, dateFrom, dateTo } = req.query;
    const drives = await Interview.getDrivesWithRounds({
      departmentScope: req.departmentScope || null,
      search,
      department,
      graduationYear,
      status,
      roundType,
      dateFrom,
      dateTo,
    });
    return res.status(200).json({
      success: true,
      data: drives,
    });
  } catch (error) {
    console.error('[GetInterviewDrives Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load interview drives',
    });
  }
};

export const createDriveWithRounds = async (req, res) => {
  try {
    const {
      jobId,
      title,
      description = '',
      targetDepartments = [],
      graduationYear = null,
      rounds = [],
    } = req.body;

    if (!jobId) {
      return res.status(400).json({ success: false, message: 'jobId is required' });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    if (!isJobEligibleForDept(job.eligibility, '', req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to create an interview drive for a job outside your department',
      });
    }

    const formattedRounds = [];
    for (let i = 0; i < rounds.length; i += 1) {
      const r = rounds[i];
      if (!r.roundName || !r.roundType || !r.scheduledAt) {
        return res.status(400).json({
          success: false,
          message: `Round ${i + 1} requires roundName, roundType, and scheduledAt`,
        });
      }
      formattedRounds.push({
        roundName: r.roundName,
        roundType: r.roundType,
        scheduledAt: new Date(r.scheduledAt),
        durationMinutes: r.durationMinutes || 60,
        venue: r.venue || 'Campus Placement Cell',
        prepTopics: parseArrayField(r.prepTopics),
        prepChecklist: parseChecklistField(r.prepChecklist),
        instructions: r.instructions || '',
        requiredDocuments: parseArrayField(r.requiredDocuments),
        reminderSettings: r.reminderSettings || { remindOnPublish: true, remind24h: true, remind1h: false },
      });
    }

    const result = await Interview.createDriveWithRoundsTx({
      jobId,
      title: title?.trim() || `${job.company} — ${job.title}`,
      description: description.trim(),
      department: req.departmentScope || '',
      targetDepartments: parseArrayField(targetDepartments),
      graduationYear,
      rounds: formattedRounds,
      createdBy: req.user._id,
    });

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'CREATE_INTERVIEW_DRIVE',
      targetType: 'INTERVIEW_DRIVE',
      targetId: result.drive.id,
      department: req.departmentScope || 'ALL',
      details: { jobId, roundsCreated: result.rounds.length },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: 'Interview drive saved as Draft',
      data: result,
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'Duplicate round number for this drive',
      });
    }
    console.error('[CreateDriveWithRounds Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create interview drive',
    });
  }
};

export const updateDriveStatus = async (req, res) => {
  try {
    const { driveId } = req.params;
    const { status } = req.body;
    if (!ALLOWED_DRIVE_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid drive status. Allowed: ${ALLOWED_DRIVE_STATUSES.join(', ')}`,
      });
    }

    const drive = await Interview.findDriveById(driveId);
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Interview drive not found' });
    }

    if (!isJobEligibleForDept(drive.eligibility, drive.department, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update drive status outside your department',
      });
    }

    const allowedNext = DRIVE_TRANSITIONS[drive.status] || [];
    if (drive.status !== status && !allowedNext.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid drive status transition: ${drive.status} → ${status}`,
      });
    }

    const updated = await Interview.updateDriveStatus(driveId, status);

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'UPDATE_DRIVE_STATUS',
      targetType: 'INTERVIEW_DRIVE',
      targetId: driveId,
      department: req.departmentScope || 'ALL',
      details: { from: drive.status, to: status },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Drive status updated to ${status}`,
      data: updated,
    });
  } catch (error) {
    console.error('[UpdateDriveStatus Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update drive status',
    });
  }
};

export const addRoundToDrive = async (req, res) => {
  try {
    const { driveId } = req.params;
    const {
      roundName,
      roundType,
      scheduledAt,
      durationMinutes = 60,
      venue = '',
      prepTopics = [],
      instructions = '',
      requiredDocuments = [],
    } = req.body;

    if (!roundName || !roundType || !scheduledAt) {
      return res.status(400).json({
        success: false,
        message: 'roundName, roundType, and scheduledAt are required',
      });
    }

    const drive = await Interview.findDriveById(driveId);
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Interview drive not found' });
    }

    if (!isJobEligibleForDept(drive.eligibility, drive.department, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to add rounds to a drive outside your department',
      });
    }

    const round = await Interview.createRound({
      driveId: drive.id,
      jobId: drive.job_id,
      roundName,
      roundType,
      scheduledAt: new Date(scheduledAt),
      durationMinutes,
      venue: venue || 'Campus Placement Cell',
      prepTopics: parseArrayField(prepTopics),
      prepChecklist: parseChecklistField(req.body.prepChecklist),
      instructions,
      requiredDocuments: parseArrayField(requiredDocuments),
      reminderSettings: req.body.reminderSettings || { remindOnPublish: true, remind24h: true, remind1h: false },
      createdBy: req.user._id,
    });

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'ADD_INTERVIEW_ROUND',
      targetType: 'INTERVIEW_ROUND',
      targetId: round.id,
      department: req.departmentScope || 'ALL',
      details: { roundName: round.roundName, roundNumber: round.roundNumber },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: 'Interview round added as Draft',
      data: round,
    });
  } catch (error) {
    console.error('[AddRoundToDrive Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to add round',
    });
  }
};

export const reorderDriveRounds = async (req, res) => {
  try {
    const { driveId } = req.params;
    const { orderedRoundIds } = req.body;
    if (!Array.isArray(orderedRoundIds) || orderedRoundIds.length === 0) {
      return res.status(400).json({ success: false, message: 'orderedRoundIds array is required' });
    }

    const drive = await Interview.findDriveById(driveId);
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Interview drive not found' });
    }

    if (!isJobEligibleForDept(drive.eligibility, drive.department, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to reorder rounds outside your department',
      });
    }

    const rounds = await Interview.reorderRounds(driveId, orderedRoundIds);
    return res.status(200).json({
      success: true,
      message: 'Round order updated',
      data: rounds,
    });
  } catch (error) {
    console.error('[ReorderDriveRounds Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to reorder rounds',
    });
  }
};

export const deleteRound = async (req, res) => {
  try {
    const { roundId } = req.params;
    const existing = await Interview.findRoundById(roundId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Round not found' });
    }

    if (!isJobEligibleForDept(existing.eligibility, existing.driveDepartment, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete rounds outside your department',
      });
    }

    if (existing.scheduleStatus === 'Completed' || existing.scheduleStatus === 'In Progress') {
      return res.status(400).json({
        success: false,
        message: `Cannot delete a round with status '${existing.scheduleStatus}'`,
      });
    }

    await Interview.deleteRound(roundId);
    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'DELETE_INTERVIEW_ROUND',
      targetType: 'INTERVIEW_ROUND',
      targetId: roundId,
      department: req.departmentScope || 'ALL',
      details: { roundName: existing.roundName },
      ipAddress: req.ip,
    });

    return res.status(200).json({ success: true, message: 'Interview round deleted' });
  } catch (error) {
    console.error('[DeleteRound Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete round',
    });
  }
};

export const updateRound = async (req, res) => {
  try {
    const { roundId } = req.params;
    const existing = await Interview.findRoundById(roundId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Round not found' });
    }

    if (!isJobEligibleForDept(existing.eligibility, existing.driveDepartment, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify interview rounds outside your department',
      });
    }

    const updates = { ...req.body };
    if (updates.scheduleStatus && !ALLOWED_SCHEDULE_STATUSES.includes(updates.scheduleStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid round status. Allowed: ${ALLOWED_SCHEDULE_STATUSES.join(', ')}`,
      });
    }
    if (updates.prepTopics !== undefined) updates.prepTopics = parseArrayField(updates.prepTopics);
    if (updates.prepChecklist !== undefined) {
      updates.prepChecklist = parseChecklistField(updates.prepChecklist);
    }
    if (updates.requiredDocuments !== undefined) {
      updates.requiredDocuments = parseArrayField(updates.requiredDocuments);
    }
    if (updates.scheduledAt !== undefined) updates.scheduledAt = new Date(updates.scheduledAt);

    const updated = await Interview.updateRound(roundId, updates);

    // If round was already Scheduled / In Progress, cancel old pending reminders and notify participants
    if (['Scheduled', 'In Progress'].includes(existing.scheduleStatus) && updated.scheduleStatus !== 'Cancelled') {
      await query(
        `UPDATE notification_logs SET status = 'CANCELLED', updated_at = NOW()
         WHERE round_id = $1 AND status IN ('PENDING', 'FAILED')`,
        [roundId]
      );
      const participants = await Interview.getParticipants(roundId, req.departmentScope || null);
      const mergedRound = { ...existing, ...updated };
      for (const p of participants) {
        await dispatchInterviewNotification({
          student: { id: p.studentId, name: p.studentName, email: p.studentEmail },
          round: mergedRound,
          triggerType: 'INTERVIEW_UPDATED',
          title: `Schedule Updated: ${mergedRound.roundName} at ${mergedRound.company}`,
          message: `Schedule updated for ${mergedRound.roundName}. Date/Time: ${new Date(mergedRound.scheduledAt).toLocaleString()}, Venue: ${mergedRound.venue}.`,
          subject: `Schedule Updated: ${mergedRound.roundName} - ${mergedRound.company}`,
          heading: 'Interview Schedule Updated',
          bannerColor: '#4f46e5',
          introText: `Please note that the schedule for <strong>${mergedRound.roundName}</strong> at <strong>${mergedRound.company}</strong> has been updated.`,
          idempotencyKey: `updated:${roundId}:${p.studentId}:${new Date(mergedRound.updatedAt).toISOString()}`,
        });
      }
    }

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'UPDATE_INTERVIEW_ROUND',
      targetType: 'INTERVIEW_ROUND',
      targetId: roundId,
      department: req.departmentScope || 'ALL',
      details: { roundName: updated.roundName, scheduleStatus: updated.scheduleStatus },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: 'Round schedule updated',
      data: updated,
    });
  } catch (error) {
    console.error('[UpdateRound Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update round',
    });
  }
};

export const publishRound = async (req, res) => {
  try {
    const { roundId } = req.params;
    const existing = await Interview.findRoundById(roundId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Round not found' });
    }

    if (!isJobEligibleForDept(existing.eligibility, existing.driveDepartment, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify interview rounds outside your department',
      });
    }

    if (existing.scheduleStatus === 'Cancelled' || existing.scheduleStatus === 'Completed') {
      return res.status(400).json({
        success: false,
        message: `Cannot publish a round with status '${existing.scheduleStatus}'`,
      });
    }

    if (!existing.venue || !existing.venue.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Physical venue is required before publishing the interview schedule',
      });
    }

    if (!existing.scheduledAt || Number.isNaN(new Date(existing.scheduledAt).getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Valid interview date and time are required before publishing',
      });
    }

    const participants = await Interview.getParticipants(roundId, req.departmentScope || null);
    if (participants.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Assign at least one participant before publishing this interview round',
      });
    }

    const wasDraft = existing.scheduleStatus === 'Draft';
    const updated = await Interview.publishRoundTx(roundId, existing.driveId);
    const mergedRound = { ...existing, ...updated };
    const shouldEmail = mergedRound.reminderSettings?.remindOnPublish !== false;

    for (const p of participants) {
      await dispatchInterviewNotification({
        student: { id: p.studentId, name: p.studentName, email: p.studentEmail },
        round: mergedRound,
        triggerType: wasDraft ? 'INTERVIEW_PUBLISHED' : 'INTERVIEW_UPDATED',
        title: `Interview ${wasDraft ? 'Scheduled' : 'Updated'}: ${mergedRound.roundName} at ${mergedRound.company}`,
        message: `You are scheduled for ${mergedRound.roundName} (${mergedRound.roundType}) on ${new Date(mergedRound.scheduledAt).toLocaleString()} at ${mergedRound.venue}.`,
        subject: `Interview ${wasDraft ? 'Scheduled' : 'Updated'}: ${mergedRound.roundName} - ${mergedRound.company}`,
        heading: `Interview Schedule ${wasDraft ? 'Published' : 'Updated'}`,
        bannerColor: '#4f46e5',
        introText: `Your interview schedule for <strong>${mergedRound.roundName}</strong> at <strong>${mergedRound.company}</strong> has been ${wasDraft ? 'published' : 'updated'}.`,
        idempotencyKey: `publish:${roundId}:${p.studentId}:${new Date().toISOString().slice(0, 16)}`,
        sendEmail: shouldEmail,
      });
    }

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PUBLISH_INTERVIEW_SCHEDULE',
      targetType: 'INTERVIEW_ROUND',
      targetId: roundId,
      department: req.departmentScope || 'ALL',
      details: { notifiedCount: participants.length, status: 'Scheduled' },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Schedule published for ${participants.length} participant(s)`,
      data: updated,
    });
  } catch (error) {
    console.error('[PublishRound Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to publish schedule',
    });
  }
};

export const cancelRound = async (req, res) => {
  try {
    const { roundId } = req.params;
    const existing = await Interview.findRoundById(roundId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Round not found' });
    }

    if (!isJobEligibleForDept(existing.eligibility, existing.driveDepartment, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify interview rounds outside your department',
      });
    }

    const updated = await Interview.setRoundStatus(roundId, 'Cancelled');
    await query(
      `UPDATE notification_logs SET status = 'CANCELLED', updated_at = NOW()
       WHERE round_id = $1 AND status IN ('PENDING', 'FAILED')`,
      [roundId]
    );
    const participants = await Interview.getParticipants(roundId, req.departmentScope || null);

    if (existing.scheduleStatus !== 'Draft') {
      const mergedRound = { ...existing, ...updated };
      for (const p of participants) {
        await dispatchInterviewNotification({
          student: { id: p.studentId, name: p.studentName, email: p.studentEmail },
          round: mergedRound,
          triggerType: 'INTERVIEW_CANCELLED',
          title: `Interview Cancelled: ${mergedRound.roundName} at ${mergedRound.company}`,
          message: `The scheduled ${mergedRound.roundName} for ${mergedRound.company} has been cancelled.`,
          subject: `Interview Cancelled: ${mergedRound.roundName} - ${mergedRound.company}`,
          heading: 'Interview Round Cancelled',
          bannerColor: '#dc2626',
          introText: `Please be informed that <strong>${mergedRound.roundName}</strong> for <strong>${mergedRound.company}</strong> has been cancelled.`,
          idempotencyKey: `cancel:${roundId}:${p.studentId}`,
        });
      }
    }

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'CANCEL_INTERVIEW_ROUND',
      targetType: 'INTERVIEW_ROUND',
      targetId: roundId,
      department: req.departmentScope || 'ALL',
      details: { roundName: existing.roundName },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: 'Interview round cancelled',
      data: updated,
    });
  } catch (error) {
    console.error('[CancelRound Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to cancel round',
    });
  }
};

export const getCandidatePool = async (req, res) => {
  try {
    const { jobId } = req.params;
    const { mode = 'applied', search = '' } = req.query;

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    let sql = '';
    let params = [];

    if (mode === 'applied' || mode === 'shortlisted') {
      params = [jobId];
      const statusClause =
        mode === 'shortlisted' ? `AND a.status IN ('Shortlisted', 'Interview')` : '';
      let deptFilter = '';
      if (req.departmentScope) {
        params.push(req.departmentScope);
        deptFilter = `AND LOWER(TRIM(u.department)) = LOWER(TRIM($${params.length}))`;
      }
      sql = `
        SELECT u.id, u.name, u.email, u.roll_number, u.department, u.graduation_year, u.cgpa,
               a.id AS application_id, a.status AS application_status
        FROM applications a
        INNER JOIN users u ON a.student_id = u.id
        WHERE a.job_id = $1 ${statusClause} ${deptFilter}
        ORDER BY u.department ASC, u.roll_number ASC
      `;
    } else {
      params = [jobId];
      let deptFilter = '';
      if (req.departmentScope) {
        params.push(req.departmentScope);
        deptFilter = `AND LOWER(TRIM(u.department)) = LOWER(TRIM($${params.length}))`;
      }
      sql = `
        SELECT u.id, u.name, u.email, u.roll_number, u.department, u.graduation_year, u.cgpa,
               a.id AS application_id, a.status AS application_status
        FROM users u
        LEFT JOIN applications a ON a.student_id = u.id AND a.job_id = $1
        WHERE u.role = 'STUDENT' ${deptFilter}
        ORDER BY u.department ASC, u.roll_number ASC
      `;
    }

    const resRows = await query(sql, params);
    let mapped = resRows.rows.map((u) => {
      const elig = checkStudentEligibility(u, job);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        rollNumber: u.roll_number,
        department: u.department,
        graduationYear: u.graduation_year ? Number(u.graduation_year) : null,
        cgpa: Number(u.cgpa || 0),
        applicationId: u.application_id || null,
        applicationStatus: u.application_status || 'Not Applied',
        isEligible: elig.isEligible,
        eligibilityReason: elig.reason,
      };
    });

    if (mode === 'eligible') {
      mapped = mapped.filter((u) => u.isEligible);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      mapped = mapped.filter(
        (u) =>
          u.name?.toLowerCase().includes(q) ||
          u.rollNumber?.toLowerCase().includes(q) ||
          u.department?.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, data: mapped });
  } catch (error) {
    console.error('[GetCandidatePool Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load candidates',
    });
  }
};

export const getRoundParticipants = async (req, res) => {
  try {
    const participants = await Interview.getParticipants(
      req.params.roundId,
      req.departmentScope || null
    );
    return res.status(200).json({ success: true, data: participants });
  } catch (error) {
    console.error('[GetRoundParticipants Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load participants',
    });
  }
};

export const assignParticipants = async (req, res) => {
  try {
    const { roundId } = req.params;
    const { studentIds = [] } = req.body;

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one student to assign',
      });
    }

    const round = await Interview.findRoundById(roundId);
    if (!round) {
      return res.status(404).json({ success: false, message: 'Round not found' });
    }

    if (!isJobEligibleForDept(round.eligibility, round.driveDepartment, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to assign participants to a round outside your department',
      });
    }

    const studentsRes = await query(
      `SELECT u.*, a.id AS application_id
       FROM users u
       LEFT JOIN applications a ON a.student_id = u.id AND a.job_id = $2
       WHERE u.id = ANY($1::uuid[]) AND u.role = 'STUDENT'`,
      [studentIds, round.jobId]
    );

    if (studentsRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No valid student accounts found' });
    }

    if (req.departmentScope) {
      const outsideDept = studentsRes.rows.find(
        (s) => s.department?.toLowerCase() !== req.departmentScope.toLowerCase()
      );
      if (outsideDept) {
        return res.status(403).json({
          success: false,
          message: `Cannot assign student '${outsideDept.name}' from department '${outsideDept.department}'`,
        });
      }
    }

    const ineligible = [];
    const eligibleStudents = [];
    for (const st of studentsRes.rows) {
      const elig = checkStudentEligibility(st, { eligibility: round.eligibility });
      if (!elig.isEligible) {
        ineligible.push(`${st.name} (${elig.reason})`);
      } else {
        eligibleStudents.push(st);
      }
    }

    if (ineligible.length > 0 && eligibleStudents.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Selected student(s) do not meet job eligibility: ${ineligible.join('; ')}`,
      });
    }

    let added = 0;
    for (const st of eligibleStudents) {
      const ins = await query(
        `INSERT INTO interview_participants (round_id, drive_id, student_id, application_id, assigned_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (round_id, student_id) DO NOTHING
         RETURNING id`,
        [round.id, round.driveId, st.id, st.application_id || null, req.user._id]
      );
      if (ins.rows.length > 0) {
        added += 1;
        if (round.roundNumber > 1 && ['Scheduled', 'In Progress'].includes(round.scheduleStatus)) {
          await dispatchInterviewNotification({
            student: { id: st.id, name: st.name, email: st.email },
            round,
            triggerType: 'NEXT_ROUND_PROMOTED',
            title: `Next Round Unlocked: ${round.roundName} at ${round.company}`,
            message: `Congratulations! You have been assigned to ${round.roundName} (${round.roundType}) for ${round.company} at ${round.venue}.`,
            subject: `Next Round: ${round.roundName} - ${round.company}`,
            heading: 'Advanced to Next Interview Round',
            bannerColor: '#059669',
            introText: `Congratulations! You have advanced to <strong>${round.roundName}</strong> at <strong>${round.company}</strong>.`,
            idempotencyKey: `next_round:${round.id}:${st.id}`,
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: `${added} participant(s) assigned${ineligible.length ? ` (${ineligible.length} ineligible skipped)` : ''}`,
      added,
      skippedIneligible: ineligible,
    });
  } catch (error) {
    console.error('[AssignParticipants Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to assign participants',
    });
  }
};

export const removeParticipant = async (req, res) => {
  try {
    const participant = await Interview.findParticipantById(req.params.participantId);
    if (!participant) {
      return res.status(404).json({ success: false, message: 'Participant not found' });
    }

    if (
      req.departmentScope &&
      participant.department?.toLowerCase() !== req.departmentScope.toLowerCase()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to remove participants outside your department',
      });
    }

    await query('DELETE FROM interview_participants WHERE id = $1', [participant.id]);
    return res.status(200).json({ success: true, message: 'Participant removed' });
  } catch (error) {
    console.error('[RemoveParticipant Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to remove participant',
    });
  }
};

export const updateParticipantResult = async (req, res) => {
  try {
    const { attendanceStatus, resultStatus, remarks } = req.body;
    if (resultStatus !== undefined && !ALLOWED_RESULT_STATUSES.includes(resultStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid resultStatus. Allowed: ${ALLOWED_RESULT_STATUSES.join(', ')}`,
      });
    }
    if (attendanceStatus !== undefined && !ALLOWED_ATTENDANCE_STATUSES.includes(attendanceStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid attendanceStatus. Allowed: ${ALLOWED_ATTENDANCE_STATUSES.join(', ')}`,
      });
    }

    const participant = await Interview.findParticipantById(req.params.participantId);
    if (!participant) {
      return res.status(404).json({ success: false, message: 'Participant not found' });
    }

    if (
      req.departmentScope &&
      participant.department?.toLowerCase() !== req.departmentScope.toLowerCase()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update results outside your department',
      });
    }

    const updated = await Interview.updateParticipantResult(participant.id, {
      attendanceStatus,
      resultStatus,
      remarks,
      actorName: req.user.name,
    });

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'UPDATE_INTERVIEW_RESULT',
      targetType: 'INTERVIEW_PARTICIPANT',
      targetId: participant.id,
      department: participant.department || '',
      details: { attendanceStatus: updated.attendance_status, resultStatus: updated.result_status },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: 'Participant updated',
      data: updated,
    });
  } catch (error) {
    console.error('[UpdateParticipantResult Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update result',
    });
  }
};

export const bulkUpdateResults = async (req, res) => {
  try {
    const { participantIds = [], attendanceStatus, resultStatus, remarks } = req.body;
    if (!Array.isArray(participantIds) || participantIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one participant' });
    }
    if (resultStatus !== undefined && !ALLOWED_RESULT_STATUSES.includes(resultStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid resultStatus' });
    }
    if (attendanceStatus !== undefined && !ALLOWED_ATTENDANCE_STATUSES.includes(attendanceStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid attendanceStatus' });
    }

    let updatedCount = 0;
    for (const pid of participantIds) {
      const p = await Interview.findParticipantById(pid);
      if (!p) continue;
      if (req.departmentScope && p.department?.toLowerCase() !== req.departmentScope.toLowerCase()) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to update participants outside your department',
        });
      }
      await Interview.updateParticipantResult(pid, {
        attendanceStatus,
        resultStatus,
        remarks,
        actorName: req.user.name,
      });
      updatedCount += 1;
    }

    return res.status(200).json({
      success: true,
      message: `Updated ${updatedCount} participant(s)`,
      updatedCount,
    });
  } catch (error) {
    console.error('[BulkUpdateResults Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to bulk update results',
    });
  }
};

export const publishRoundResults = async (req, res) => {
  try {
    const { roundId } = req.params;
    const { published = true } = req.body;
    const existing = await Interview.findRoundById(roundId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Round not found' });
    }
    if (!isJobEligibleForDept(existing.eligibility, existing.driveDepartment, req.departmentScope)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to publish results outside your department',
      });
    }
    const updated = await Interview.setResultsPublished(roundId, published);

    if (published && existing) {
      const participants = await Interview.getParticipants(roundId, req.departmentScope || null);
      const mergedRound = { ...existing, ...updated };
      for (const p of participants) {
        const advanced = ['Passed', 'Shortlisted', 'Selected'].includes(p.resultStatus);
        await dispatchInterviewNotification({
          student: { id: p.studentId, name: p.studentName, email: p.studentEmail },
          round: mergedRound,
          triggerType: advanced ? 'NEXT_ROUND_PROMOTED' : 'RESULT_PUBLISHED',
          title: `Result Published: ${mergedRound.roundName} (${p.resultStatus})`,
          message: `Your result for ${mergedRound.roundName} at ${mergedRound.company} is: ${p.resultStatus}.${advanced ? ' You are eligible for the next stage!' : ''}`,
          subject: `Interview Result: ${mergedRound.roundName} - ${mergedRound.company}`,
          heading: 'Interview Result Published',
          bannerColor: advanced ? '#059669' : '#4f46e5',
          introText: `Your result for <strong>${mergedRound.roundName}</strong> at <strong>${mergedRound.company}</strong> has been published.`,
          extraNote: `Outcome: ${p.resultStatus}${p.remarks ? ` — "${p.remarks}"` : ''}`,
          idempotencyKey: `result:${roundId}:${p.studentId}:${p.resultStatus}`,
        });
      }
    }

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: published ? 'PUBLISH_ROUND_RESULTS' : 'UNPUBLISH_ROUND_RESULTS',
      targetType: 'INTERVIEW_ROUND',
      targetId: roundId,
      department: req.departmentScope || 'ALL',
      details: { published },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: published ? 'Results published to students' : 'Results hidden from students',
      data: updated,
    });
  } catch (error) {
    console.error('[PublishRoundResults Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update results visibility',
    });
  }
};

export const getMyInterviews = async (req, res) => {
  try {
    const interviews = await Interview.getStudentInterviews(req.user._id);
    return res.status(200).json({
      success: true,
      data: interviews,
    });
  } catch (error) {
    console.error('[GetMyInterviews Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load your interview schedule',
    });
  }
};

export const getMyInterviewDetail = async (req, res) => {
  try {
    const detail = await Interview.getStudentInterviewDetail(req.user._id, req.params.roundId);
    if (!detail) {
      return res.status(403).json({
        success: false,
        message: 'Interview round not found or not assigned to your account',
      });
    }
    return res.status(200).json({
      success: true,
      data: detail,
    });
  } catch (error) {
    console.error('[GetMyInterviewDetail Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load interview details',
    });
  }
};

export const updateMyChecklist = async (req, res) => {
  try {
    const { completedItems } = req.body;
    if (!Array.isArray(completedItems)) {
      return res.status(400).json({
        success: false,
        message: 'completedItems must be an array',
      });
    }

    const result = await Interview.updateChecklistProgress(
      req.user._id,
      req.params.roundId,
      completedItems
    );

    if (!result) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to this interview round',
      });
    }

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('[UpdateMyChecklist Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save checklist progress',
    });
  }
};
