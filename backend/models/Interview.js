import { query, withTransaction } from '../config/db.js';

export const ALLOWED_ROUND_TYPES = [
  'Coding',
  'Aptitude',
  'Technical',
  'HR',
  'Group Discussion',
  'Managerial',
];

export const ALLOWED_DRIVE_STATUSES = [
  'Draft',
  'Published',
  'In Progress',
  'Completed',
  'Cancelled',
];

export const DRIVE_TRANSITIONS = {
  Draft: ['Published', 'Cancelled'],
  Published: ['In Progress', 'Completed', 'Cancelled'],
  'In Progress': ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

export const ALLOWED_SCHEDULE_STATUSES = [
  'Draft',
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
];

export const ALLOWED_ATTENDANCE_STATUSES = ['Pending', 'Attended', 'Absent'];

export const ALLOWED_RESULT_STATUSES = [
  'Pending',
  'Invited',
  'Scheduled',
  'Passed',
  'Failed',
  'Shortlisted',
  'Selected',
  'Rejected',
];

export function checkStudentEligibility(student, job) {
  const minCgpa = Number(job.eligibility?.minCgpa || 0);
  const allowedDepts = Array.isArray(job.eligibility?.departments)
    ? job.eligibility.departments
    : [];

  const meetsCgpa = !minCgpa || Number(student.cgpa || 0) >= minCgpa;
  const meetsDept =
    allowedDepts.length === 0 ||
    allowedDepts.includes('All') ||
    (student.department &&
      allowedDepts.some((d) => d.toLowerCase() === student.department.toLowerCase()));

  const isEligible = meetsCgpa && meetsDept;
  const reason = !meetsCgpa
    ? `CGPA ${student.cgpa || 0} < required ${minCgpa}`
    : !meetsDept
    ? `Department ${student.department || 'None'} not in [${allowedDepts.join(', ')}]`
    : 'Eligible';

  return { isEligible, reason };
}

function mapRoundRow(r) {
  return {
    id: r.id,
    driveId: r.drive_id,
    jobId: r.job_id,
    roundNumber: Number(r.round_number),
    roundName: r.round_name,
    roundType: r.round_type,
    scheduledAt: r.scheduled_at,
    durationMinutes: Number(r.duration_minutes || 60),
    mode: 'Offline',
    venue: r.venue || '',
    prepTopics: Array.isArray(r.prep_topics) ? r.prep_topics : [],
    prepChecklist: Array.isArray(r.prep_checklist) ? r.prep_checklist : [],
    instructions: r.instructions || '',
    requiredDocuments: Array.isArray(r.required_documents) ? r.required_documents : [],
    scheduleStatus: r.schedule_status,
    resultsPublished: Boolean(r.results_published),
    reminderSettings: r.reminder_settings || { remindOnPublish: true, remind24h: true, remind1h: false },
    publishedAt: r.published_at,
    participantCount: r.participant_count !== undefined ? Number(r.participant_count) : 0,
    pendingResultsCount: r.pending_results_count !== undefined ? Number(r.pending_results_count) : 0,
    jobTitle: r.job_title,
    company: r.company,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const Interview = {
  async getDashboardStats({ departmentScope = null } = {}) {
    const params = [];
    let driveDeptWhere = '';
    let partDeptWhere = '';
    let auditDeptWhere = '';

    if (departmentScope) {
      params.push(departmentScope);
      driveDeptWhere = `
        WHERE (
          j.eligibility->'departments' @> '["All"]'::jsonb
          OR j.eligibility->'departments' @> to_jsonb(ARRAY[$1::text])
          OR jsonb_array_length(COALESCE(j.eligibility->'departments', '[]'::jsonb)) = 0
          OR LOWER(TRIM(idrv.department)) = LOWER(TRIM($1))
        )
      `;
      partDeptWhere = `AND LOWER(TRIM(u.department)) = LOWER(TRIM($1))`;
      auditDeptWhere = `AND LOWER(TRIM(al.department)) = LOWER(TRIM($1))`;
    }

    const [drivesCountRes, roundsStatsRes, partStatsRes, reqResultsRes, activityRes] = await Promise.all([
      query(
        `SELECT COUNT(DISTINCT idrv.id)::int AS total_drives
         FROM interview_drives idrv
         INNER JOIN jobs j ON idrv.job_id = j.id
         ${driveDeptWhere}`,
        params
      ),
      query(
        `SELECT
          COUNT(*) FILTER (WHERE ir.schedule_status IN ('Scheduled', 'In Progress') AND ir.scheduled_at >= NOW())::int AS upcoming_interviews,
          COUNT(*) FILTER (WHERE ir.schedule_status = 'Completed')::int AS completed_interviews,
          COUNT(*) FILTER (WHERE ir.schedule_status = 'Draft')::int AS draft_schedules
         FROM interview_rounds ir
         INNER JOIN interview_drives idrv ON ir.drive_id = idrv.id
         INNER JOIN jobs j ON ir.job_id = j.id
         ${driveDeptWhere}`,
        params
      ),
      query(
        `SELECT
          COUNT(ip.id)::int AS total_participants,
          COUNT(ip.id) FILTER (WHERE ip.result_status IN ('Pending', 'Invited', 'Scheduled') AND ir.schedule_status != 'Cancelled')::int AS pending_results
         FROM interview_participants ip
         INNER JOIN interview_rounds ir ON ip.round_id = ir.id
         INNER JOIN users u ON ip.student_id = u.id
         WHERE 1=1 ${partDeptWhere}`,
        params
      ),
      query(
        `SELECT
          ir.id, ir.round_number, ir.round_name, ir.round_type, ir.scheduled_at, ir.schedule_status,
          j.company, j.title AS job_title,
          COUNT(ip.id) FILTER (WHERE ip.result_status IN ('Pending', 'Invited', 'Scheduled'))::int AS pending_count
         FROM interview_rounds ir
         INNER JOIN interview_drives idrv ON ir.drive_id = idrv.id
         INNER JOIN jobs j ON ir.job_id = j.id
         INNER JOIN interview_participants ip ON ip.round_id = ir.id
         INNER JOIN users u ON ip.student_id = u.id
         WHERE ir.schedule_status IN ('Scheduled', 'In Progress', 'Completed')
           ${partDeptWhere}
         GROUP BY ir.id, j.company, j.title
         HAVING COUNT(ip.id) FILTER (WHERE ip.result_status IN ('Pending', 'Invited', 'Scheduled')) > 0
         ORDER BY ir.scheduled_at ASC
         LIMIT 6`,
        params
      ),
      query(
        `SELECT al.id, al.action, al.target_type, al.department, al.details, al.created_at, u.name AS actor_name
         FROM audit_logs al
         LEFT JOIN users u ON al.actor_id = u.id
         WHERE al.target_type IN ('INTERVIEW_DRIVE', 'INTERVIEW_ROUND', 'INTERVIEW_PARTICIPANT')
         ${auditDeptWhere}
         ORDER BY al.created_at DESC
         LIMIT 8`,
        params
      ),
    ]);

    return {
      totalDrives: drivesCountRes.rows[0]?.total_drives || 0,
      upcomingInterviews: roundsStatsRes.rows[0]?.upcoming_interviews || 0,
      completedInterviews: roundsStatsRes.rows[0]?.completed_interviews || 0,
      draftSchedules: roundsStatsRes.rows[0]?.draft_schedules || 0,
      totalParticipants: partStatsRes.rows[0]?.total_participants || 0,
      pendingResults: partStatsRes.rows[0]?.pending_results || 0,
      roundsRequiringResults: reqResultsRes.rows,
      recentActivities: activityRes.rows.map((r) => ({
        id: r.id,
        action: r.action,
        actorName: r.actor_name || 'Admin',
        department: r.department,
        details: r.details || {},
        createdAt: r.created_at,
      })),
    };
  },

  async getDrivesWithRounds({
    departmentScope = null,
    search = '',
    department = '',
    graduationYear = '',
    status = '',
    roundType = '',
    dateFrom = '',
    dateTo = '',
  } = {}) {
    const where = [];
    const params = [];

    if (departmentScope) {
      params.push(departmentScope);
      where.push(`(
        j.eligibility->'departments' @> '["All"]'::jsonb
        OR j.eligibility->'departments' @> to_jsonb(ARRAY[$${params.length}::text])
        OR jsonb_array_length(COALESCE(j.eligibility->'departments', '[]'::jsonb)) = 0
        OR LOWER(TRIM(idrv.department)) = LOWER(TRIM($${params.length}))
      )`);
    } else if (department && department !== 'All') {
      params.push(department);
      where.push(`(
        j.eligibility->'departments' @> to_jsonb(ARRAY[$${params.length}::text])
        OR idrv.target_departments @> to_jsonb(ARRAY[$${params.length}::text])
        OR LOWER(TRIM(idrv.department)) = LOWER(TRIM($${params.length}))
      )`);
    }

    if (graduationYear && graduationYear !== 'All') {
      params.push(Number(graduationYear));
      where.push(`(idrv.graduation_year = $${params.length} OR idrv.graduation_year IS NULL)`);
    }

    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      const p = `$${params.length}`;
      where.push(`(j.company ILIKE ${p} OR j.title ILIKE ${p} OR idrv.title ILIKE ${p})`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const drivesRes = await query(
      `SELECT
        idrv.*,
        j.title AS job_title,
        j.company,
        j.location,
        j.salary,
        j.eligibility,
        j.status AS job_status
       FROM interview_drives idrv
       INNER JOIN jobs j ON idrv.job_id = j.id
       ${whereSql}
       ORDER BY idrv.created_at DESC`,
      params
    );

    if (drivesRes.rows.length === 0) return [];

    const driveIds = drivesRes.rows.map((d) => d.id);
    const roundWhere = [`ir.drive_id = ANY($1::uuid[])`];
    const roundParams = [driveIds];

    if (status && status !== 'All') {
      roundParams.push(status);
      roundWhere.push(`ir.schedule_status = $${roundParams.length}`);
    }
    if (roundType && roundType !== 'All') {
      roundParams.push(roundType);
      roundWhere.push(`LOWER(ir.round_type) = LOWER($${roundParams.length})`);
    }
    if (dateFrom) {
      roundParams.push(new Date(dateFrom).toISOString());
      roundWhere.push(`ir.scheduled_at >= $${roundParams.length}`);
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      roundParams.push(end.toISOString());
      roundWhere.push(`ir.scheduled_at <= $${roundParams.length}`);
    }

    const roundsRes = await query(
      `SELECT
        ir.*,
        j.title AS job_title,
        j.company,
        COUNT(ip.id)::int AS participant_count,
        COUNT(ip.id) FILTER (WHERE ip.result_status IN ('Pending', 'Invited', 'Scheduled'))::int AS pending_results_count
       FROM interview_rounds ir
       INNER JOIN jobs j ON ir.job_id = j.id
       LEFT JOIN interview_participants ip ON ip.round_id = ir.id
       WHERE ${roundWhere.join(' AND ')}
       GROUP BY ir.id, j.title, j.company
       ORDER BY ir.round_number ASC, ir.scheduled_at ASC`,
      roundParams
    );

    let deptCountMap = null;
    if (departmentScope) {
      const cntRes = await query(
        `SELECT ip.round_id,
                COUNT(*)::int AS cnt,
                COUNT(*) FILTER (WHERE ip.result_status IN ('Pending', 'Invited', 'Scheduled'))::int AS pending_cnt
         FROM interview_participants ip
         INNER JOIN users u ON ip.student_id = u.id
         WHERE ip.drive_id = ANY($1::uuid[])
           AND LOWER(TRIM(u.department)) = LOWER(TRIM($2))
         GROUP BY ip.round_id`,
        [driveIds, departmentScope]
      );
      deptCountMap = new Map(cntRes.rows.map((r) => [r.round_id, r]));
    }

    const roundsByDrive = new Map();
    for (const r of roundsRes.rows) {
      const mapped = mapRoundRow(r);
      if (deptCountMap) {
        const dc = deptCountMap.get(r.id);
        mapped.participantCount = dc ? dc.cnt : 0;
        mapped.pendingResultsCount = dc ? dc.pending_cnt : 0;
      }
      if (!roundsByDrive.has(r.drive_id)) roundsByDrive.set(r.drive_id, []);
      roundsByDrive.get(r.drive_id).push(mapped);
    }

    const hasRoundFilters = Boolean(
      (status && status !== 'All') || (roundType && roundType !== 'All') || dateFrom || dateTo
    );

    return drivesRes.rows
      .map((d) => ({
        id: d.id,
        jobId: d.job_id,
        title: d.title,
        description: d.description || '',
        department: d.department || '',
        targetDepartments: Array.isArray(d.target_departments) ? d.target_departments : [],
        graduationYear: d.graduation_year ? Number(d.graduation_year) : null,
        status: d.status,
        jobTitle: d.job_title,
        company: d.company,
        location: d.location,
        salary: d.salary,
        eligibility: d.eligibility || { minCgpa: 0, departments: [] },
        jobStatus: d.job_status,
        rounds: roundsByDrive.get(d.id) || [],
        createdAt: d.created_at,
      }))
      .filter((d) => !hasRoundFilters || d.rounds.length > 0);
  },

  async findDriveById(driveId) {
    const res = await query(
      `SELECT idrv.*, j.eligibility, j.title AS job_title, j.company
       FROM interview_drives idrv
       INNER JOIN jobs j ON idrv.job_id = j.id
       WHERE idrv.id = $1 LIMIT 1`,
      [driveId]
    );
    return res.rows[0] || null;
  },

  async findDriveByJobId(jobId) {
    const res = await query('SELECT * FROM interview_drives WHERE job_id = $1 LIMIT 1', [jobId]);
    return res.rows[0] || null;
  },

  async createDriveWithRoundsTx({
    jobId,
    title,
    description = '',
    department = '',
    targetDepartments = [],
    graduationYear = null,
    rounds = [],
    createdBy,
  }) {
    return await withTransaction(async (client) => {
      let driveRes = await client.query(
        'SELECT * FROM interview_drives WHERE job_id = $1 LIMIT 1',
        [jobId]
      );
      let drive = driveRes.rows[0];
      if (!drive) {
        const insDrive = await client.query(
          `INSERT INTO interview_drives (
            job_id, title, description, department, target_departments, graduation_year, status, created_by
          ) VALUES ($1, $2, $3, $4, $5, $6, 'Draft', $7)
          RETURNING *`,
          [
            jobId,
            title,
            description,
            department,
            JSON.stringify(targetDepartments || []),
            graduationYear ? Number(graduationYear) : null,
            createdBy,
          ]
        );
        drive = insDrive.rows[0];
      }

      const maxRes = await client.query(
        'SELECT COALESCE(MAX(round_number), 0)::int AS max_num FROM interview_rounds WHERE drive_id = $1',
        [drive.id]
      );
      let nextNum = (maxRes.rows[0]?.max_num || 0) + 1;

      const createdRounds = [];
      for (const r of rounds) {
        const insRound = await client.query(
          `INSERT INTO interview_rounds (
            drive_id, job_id, round_number, round_name, round_type, scheduled_at,
            duration_minutes, mode, meeting_link, venue, prep_topics, prep_checklist,
            instructions, required_documents, schedule_status, reminder_settings, created_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'Offline', '', $8, $9, $10, $11, $12, 'Draft', $13, $14)
          RETURNING *`,
          [
            drive.id,
            jobId,
            nextNum,
            r.roundName.trim(),
            r.roundType.trim(),
            r.scheduledAt,
            Number(r.durationMinutes || 60),
            r.venue || 'Campus Placement Cell',
            JSON.stringify(r.prepTopics || []),
            JSON.stringify(r.prepChecklist || []),
            r.instructions || '',
            JSON.stringify(r.requiredDocuments || []),
            JSON.stringify(r.reminderSettings || { remindOnPublish: true, remind24h: true, remind1h: false }),
            createdBy,
          ]
        );
        nextNum += 1;
        createdRounds.push(mapRoundRow(insRound.rows[0]));
      }

      return { drive, rounds: createdRounds };
    });
  },

  async updateDriveStatus(driveId, newStatus) {
    const res = await query(
      `UPDATE interview_drives SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [newStatus, driveId]
    );
    return res.rows[0] || null;
  },

  async findRoundById(roundId) {
    const res = await query(
      `SELECT ir.*, j.title AS job_title, j.company, j.eligibility, idrv.department AS drive_department, idrv.status AS drive_status
       FROM interview_rounds ir
       INNER JOIN jobs j ON ir.job_id = j.id
       INNER JOIN interview_drives idrv ON ir.drive_id = idrv.id
       WHERE ir.id = $1 LIMIT 1`,
      [roundId]
    );
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      ...mapRoundRow(r),
      eligibility: r.eligibility || { minCgpa: 0, departments: [] },
      driveDepartment: r.drive_department || '',
      driveStatus: r.drive_status || 'Draft',
    };
  },

  async createRound(data) {
    const countRes = await query(
      'SELECT COALESCE(MAX(round_number), 0)::int AS max_num FROM interview_rounds WHERE drive_id = $1',
      [data.driveId]
    );
    const nextNum = data.roundNumber ? Number(data.roundNumber) : (countRes.rows[0]?.max_num || 0) + 1;

    const res = await query(
      `INSERT INTO interview_rounds (
        drive_id, job_id, round_number, round_name, round_type, scheduled_at,
        duration_minutes, mode, meeting_link, venue, prep_topics, prep_checklist, instructions,
        required_documents, schedule_status, reminder_settings, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'Offline', '', $8, $9, $10, $11, $12, 'Draft', $13, $14)
      RETURNING *`,
      [
        data.driveId,
        data.jobId,
        nextNum,
        data.roundName.trim(),
        data.roundType.trim(),
        data.scheduledAt,
        Number(data.durationMinutes || 60),
        data.venue || 'Campus Placement Cell',
        JSON.stringify(data.prepTopics || []),
        JSON.stringify(data.prepChecklist || []),
        data.instructions || '',
        JSON.stringify(data.requiredDocuments || []),
        JSON.stringify(data.reminderSettings || { remindOnPublish: true, remind24h: true, remind1h: false }),
        data.createdBy,
      ]
    );
    return mapRoundRow(res.rows[0]);
  },

  async updateRound(roundId, updates) {
    const existing = await this.findRoundById(roundId);
    if (!existing) return null;

    const res = await query(
      `UPDATE interview_rounds
       SET
         round_name = COALESCE($1, round_name),
         round_type = COALESCE($2, round_type),
         scheduled_at = COALESCE($3, scheduled_at),
         duration_minutes = COALESCE($4, duration_minutes),
         mode = 'Offline',
         meeting_link = '',
         venue = COALESCE($5, venue),
         prep_topics = COALESCE($6, prep_topics),
         prep_checklist = COALESCE($7, prep_checklist),
         instructions = COALESCE($8, instructions),
         required_documents = COALESCE($9, required_documents),
         schedule_status = COALESCE($10, schedule_status),
         reminder_settings = COALESCE($11, reminder_settings),
         updated_at = NOW()
       WHERE id = $12
       RETURNING *`,
      [
        updates.roundName !== undefined ? updates.roundName.trim() : null,
        updates.roundType !== undefined ? updates.roundType.trim() : null,
        updates.scheduledAt !== undefined ? updates.scheduledAt : null,
        updates.durationMinutes !== undefined ? Number(updates.durationMinutes) : null,
        updates.venue !== undefined ? updates.venue : null,
        updates.prepTopics !== undefined ? JSON.stringify(updates.prepTopics) : null,
        updates.prepChecklist !== undefined ? JSON.stringify(updates.prepChecklist) : null,
        updates.instructions !== undefined ? updates.instructions : null,
        updates.requiredDocuments !== undefined ? JSON.stringify(updates.requiredDocuments) : null,
        updates.scheduleStatus !== undefined ? updates.scheduleStatus : null,
        updates.reminderSettings !== undefined ? JSON.stringify(updates.reminderSettings) : null,
        roundId,
      ]
    );
    return mapRoundRow(res.rows[0]);
  },

  async reorderRounds(driveId, orderedRoundIds) {
    return await withTransaction(async (client) => {
      for (let i = 0; i < orderedRoundIds.length; i += 1) {
        await client.query(
          'UPDATE interview_rounds SET round_number = $1 WHERE id = $2 AND drive_id = $3',
          [-1000 - i, orderedRoundIds[i], driveId]
        );
      }
      for (let i = 0; i < orderedRoundIds.length; i += 1) {
        await client.query(
          'UPDATE interview_rounds SET round_number = $1, updated_at = NOW() WHERE id = $2 AND drive_id = $3',
          [i + 1, orderedRoundIds[i], driveId]
        );
      }
      const res = await client.query(
        'SELECT * FROM interview_rounds WHERE drive_id = $1 ORDER BY round_number ASC',
        [driveId]
      );
      return res.rows.map(mapRoundRow);
    });
  },

  async deleteRound(roundId) {
    const res = await query('DELETE FROM interview_rounds WHERE id = $1 RETURNING id', [roundId]);
    return res.rows.length > 0;
  },

  async publishRoundTx(roundId, driveId) {
    return await withTransaction(async (client) => {
      const roundRes = await client.query(
        `UPDATE interview_rounds
         SET
           schedule_status = 'Scheduled',
           published_at = COALESCE(published_at, NOW()),
           updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [roundId]
      );
      await client.query(
        `UPDATE interview_drives
         SET status = CASE WHEN status = 'Draft' THEN 'Published' ELSE status END, updated_at = NOW()
         WHERE id = $1`,
        [driveId]
      );
      return roundRes.rows[0] ? mapRoundRow(roundRes.rows[0]) : null;
    });
  },

  async setRoundStatus(roundId, scheduleStatus) {
    const res = await query(
      `UPDATE interview_rounds
       SET
         schedule_status = $1::varchar,
         published_at = CASE WHEN $1::varchar IN ('Scheduled', 'In Progress') THEN COALESCE(published_at, NOW()) ELSE published_at END,
         updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [scheduleStatus, roundId]
    );
    return res.rows[0] ? mapRoundRow(res.rows[0]) : null;
  },

  async setResultsPublished(roundId, published = true) {
    const res = await query(
      `UPDATE interview_rounds
       SET results_published = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [Boolean(published), roundId]
    );
    return res.rows[0] ? mapRoundRow(res.rows[0]) : null;
  },

  async getParticipants(roundId, departmentScope = null) {
    const params = [roundId];
    let deptFilter = '';
    if (departmentScope) {
      params.push(departmentScope);
      deptFilter = `AND LOWER(TRIM(u.department)) = LOWER(TRIM($2))`;
    }

    const res = await query(
      `SELECT
        ip.*,
        u.name AS student_name,
        u.email AS student_email,
        u.roll_number,
        u.department,
        u.graduation_year,
        u.cgpa,
        a.status AS application_status
       FROM interview_participants ip
       INNER JOIN users u ON ip.student_id = u.id
       LEFT JOIN applications a ON ip.application_id = a.id
       WHERE ip.round_id = $1 ${deptFilter}
       ORDER BY u.department ASC, u.roll_number ASC`,
      params
    );

    return res.rows.map((r) => ({
      id: r.id,
      roundId: r.round_id,
      driveId: r.drive_id,
      studentId: r.student_id,
      applicationId: r.application_id,
      studentName: r.student_name,
      studentEmail: r.student_email,
      rollNumber: r.roll_number,
      department: r.department,
      graduationYear: r.graduation_year ? Number(r.graduation_year) : null,
      cgpa: Number(r.cgpa || 0),
      applicationStatus: r.application_status || null,
      attendanceStatus: r.attendance_status || 'Pending',
      resultStatus: r.result_status,
      remarks: r.remarks || '',
      resultHistory: Array.isArray(r.result_history) ? r.result_history : [],
      updatedAt: r.updated_at,
    }));
  },

  async findParticipantById(participantId) {
    const res = await query(
      `SELECT ip.*, u.department, u.name AS student_name, u.email AS student_email
       FROM interview_participants ip
       INNER JOIN users u ON ip.student_id = u.id
       WHERE ip.id = $1 LIMIT 1`,
      [participantId]
    );
    return res.rows[0] || null;
  },

  async updateParticipantResult(participantId, { attendanceStatus, resultStatus, remarks, actorName = 'Admin' }) {
    const existing = await this.findParticipantById(participantId);
    if (!existing) return null;

    const nextAttendance = attendanceStatus !== undefined ? attendanceStatus : (existing.attendance_status || 'Pending');
    const nextResult = resultStatus !== undefined ? resultStatus : existing.result_status;
    const nextRemarks = remarks !== undefined ? remarks : (existing.remarks || '');

    const history = Array.isArray(existing.result_history) ? [...existing.result_history] : [];
    history.push({
      attendanceStatus: nextAttendance,
      status: nextResult,
      remarks: nextRemarks || `Updated to ${nextResult} (${nextAttendance})`,
      updatedBy: actorName,
      date: new Date().toISOString(),
    });

    const res = await query(
      `UPDATE interview_participants
       SET attendance_status = $1, result_status = $2, remarks = $3, result_history = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [nextAttendance, nextResult, nextRemarks, JSON.stringify(history), participantId]
    );
    return res.rows[0];
  },

  async getStudentInterviews(studentId) {
    const res = await query(
      `SELECT
        ip.id AS participant_id,
        ip.attendance_status,
        ip.result_status,
        ip.remarks,
        ip.result_history,
        ir.*,
        idrv.title AS drive_title,
        j.title AS job_title,
        j.company,
        j.location,
        j.salary,
        j.description AS job_description,
        a.status AS application_status,
        icp.completed_items
       FROM interview_participants ip
       INNER JOIN interview_rounds ir ON ip.round_id = ir.id
       INNER JOIN interview_drives idrv ON ir.drive_id = idrv.id
       INNER JOIN jobs j ON ir.job_id = j.id
       LEFT JOIN applications a ON ip.application_id = a.id
       LEFT JOIN interview_checklist_progress icp
         ON icp.round_id = ir.id AND icp.student_id = ip.student_id
       WHERE ip.student_id = $1
         AND ir.schedule_status != 'Draft'
       ORDER BY ir.round_number ASC, ir.scheduled_at ASC`,
      [studentId]
    );

    return res.rows.map((r) => {
      const resultsVisible = Boolean(r.results_published);
      const checklist = Array.isArray(r.prep_checklist) ? r.prep_checklist : [];
      const completedItems = Array.isArray(r.completed_items) ? r.completed_items : [];
      const validCompleted = completedItems.filter((id) =>
        checklist.some((item) => item.id === id)
      );
      const total = checklist.length;
      const completed = validCompleted.length;
      const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        participantId: r.participant_id,
        roundId: r.id,
        driveId: r.drive_id,
        driveTitle: r.drive_title,
        jobId: r.job_id,
        company: r.company,
        jobTitle: r.job_title,
        jobDescription: r.job_description,
        location: r.location,
        salary: r.salary,
        applicationStatus: r.application_status || 'Shortlisted',
        attendanceStatus: r.attendance_status || 'Pending',
        roundNumber: Number(r.round_number),
        roundName: r.round_name,
        roundType: r.round_type,
        scheduledAt: r.scheduled_at,
        durationMinutes: Number(r.duration_minutes || 60),
        mode: 'Offline',
        venue: r.schedule_status === 'Cancelled' ? '' : (r.venue || ''),
        prepTopics: Array.isArray(r.prep_topics) ? r.prep_topics : [],
        prepChecklist: checklist,
        completedChecklistItems: validCompleted,
        checklistProgress: { completed, total, percentage },
        instructions: r.instructions || '',
        requiredDocuments: Array.isArray(r.required_documents) ? r.required_documents : [],
        scheduleStatus: r.schedule_status,
        resultsPublished: resultsVisible,
        resultStatus: resultsVisible ? r.result_status : 'Pending (Not Published)',
        remarks: resultsVisible ? (r.remarks || '') : '',
        resultHistory: resultsVisible && Array.isArray(r.result_history) ? r.result_history : [],
      };
    });
  },

  async getStudentInterviewDetail(studentId, roundId) {
    const all = await this.getStudentInterviews(studentId);
    const current = all.find((i) => i.roundId === roundId);
    if (!current) return null;
    const driveTimeline = all
      .filter((i) => i.driveId === current.driveId)
      .sort((a, b) => a.roundNumber - b.roundNumber);
    return { ...current, driveTimeline };
  },

  async updateChecklistProgress(studentId, roundId, completedItems) {
    const roundRes = await query(
      `SELECT ir.prep_checklist
       FROM interview_participants ip
       INNER JOIN interview_rounds ir ON ip.round_id = ir.id
       WHERE ip.student_id = $1 AND ip.round_id = $2 AND ir.schedule_status != 'Draft'
       LIMIT 1`,
      [studentId, roundId]
    );
    if (roundRes.rows.length === 0) return null;

    const checklist = Array.isArray(roundRes.rows[0].prep_checklist)
      ? roundRes.rows[0].prep_checklist
      : [];
    const validIds = new Set(checklist.map((item) => item.id));
    const filtered = Array.from(new Set((completedItems || []).filter((id) => validIds.has(id))));

    await query(
      `INSERT INTO interview_checklist_progress (round_id, student_id, completed_items, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (round_id, student_id) DO UPDATE SET
         completed_items = EXCLUDED.completed_items,
         updated_at = NOW()`,
      [roundId, studentId, JSON.stringify(filtered)]
    );

    const total = checklist.length;
    const completed = filtered.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      completedChecklistItems: filtered,
      checklistProgress: { completed, total, percentage },
    };
  },
};
