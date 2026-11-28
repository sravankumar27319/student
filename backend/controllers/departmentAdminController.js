import { query } from '../config/db.js';
import { User } from '../models/User.js';
import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { Roster } from '../models/Roster.js';

export const getDepartmentStats = async (req, res) => {
  try {
    const dept = req.departmentScope;

    const [
      totalRegisteredUsers,
      rosterStats,
      unregisteredRes,
      recentRegsRes,
      appStatsRes,
      statusRows,
      eligibleDrivesRes,
      upcomingInterviewsRes,
    ] = await Promise.all([
      User.countDocuments({ role: 'STUDENT', department: dept }),
      Roster.getRegistrationStats(dept),
      Roster.findWithRegistration({ department: dept, status: 'unregistered', page: 1, limit: 5 }),
      query(
        `SELECT id, name, email, roll_number, cgpa, created_at
         FROM users
         WHERE role = 'STUDENT' AND LOWER(TRIM(department)) = LOWER(TRIM($1))
         ORDER BY created_at DESC
         LIMIT 5`,
        [dept]
      ),
      query(
        `SELECT
          COUNT(*)::int AS total_applications,
          COUNT(*) FILTER (WHERE a.status = 'Selected')::int AS selected_count,
          COUNT(*) FILTER (WHERE a.status = 'Interview')::int AS interview_count,
          COUNT(*) FILTER (WHERE a.status = 'Shortlisted')::int AS shortlisted_count
         FROM applications a
         INNER JOIN users u ON a.student_id = u.id
         WHERE u.role = 'STUDENT' AND LOWER(TRIM(u.department)) = LOWER(TRIM($1))`,
        [dept]
      ),
      query(
        `SELECT a.status, COUNT(*)::int AS count
         FROM applications a
         INNER JOIN users u ON a.student_id = u.id
         WHERE u.role = 'STUDENT' AND LOWER(TRIM(u.department)) = LOWER(TRIM($1))
         GROUP BY a.status`,
        [dept]
      ),
      query(
        `SELECT COUNT(*)::int AS count
         FROM jobs
         WHERE status = 'OPEN'
           AND (
             eligibility->'departments' @> '["All"]'::jsonb
             OR eligibility->'departments' @> to_jsonb(ARRAY[$1::text])
             OR jsonb_array_length(COALESCE(eligibility->'departments', '[]'::jsonb)) = 0
           )`,
        [dept]
      ),
      query(
        `SELECT a.id, a.status, a.updated_at, u.name AS student_name, u.roll_number, j.title AS job_title, j.company
         FROM applications a
         INNER JOIN users u ON a.student_id = u.id
         INNER JOIN jobs j ON a.job_id = j.id
         WHERE u.role = 'STUDENT'
           AND LOWER(TRIM(u.department)) = LOWER(TRIM($1))
           AND a.status IN ('Interview', 'Shortlisted')
         ORDER BY a.updated_at DESC
         LIMIT 5`,
        [dept]
      ),
    ]);

    const statusBreakdown = {
      Applied: 0,
      'Under Review': 0,
      Shortlisted: 0,
      Interview: 0,
      Selected: 0,
      Rejected: 0,
      Withdrawn: 0,
    };
    statusRows.rows.forEach((r) => {
      if (r.status) statusBreakdown[r.status] = r.count;
    });

    const recentApps = await Application.find()
      .populate('studentId', 'name email rollNumber department')
      .populate('jobId', 'title company salary')
      .sort({ appliedAt: -1 });

    const deptRecentApplications = recentApps
      .filter((a) => a.studentId && a.studentId.department?.toLowerCase() === dept.toLowerCase())
      .slice(0, 6);

    const row = appStatsRes.rows[0] || {};

    return res.status(200).json({
      success: true,
      data: {
        department: dept,
        totalStudents: rosterStats.totalRoster || totalRegisteredUsers,
        totalRoster: rosterStats.totalRoster,
        registeredStudents: rosterStats.registeredCount,
        unregisteredStudents: rosterStats.unregisteredCount,
        registrationPercentage: rosterStats.registrationPercentage,
        activeDrives: eligibleDrivesRes.rows[0]?.count || 0,
        totalApplications: row.total_applications || 0,
        selectedStudents: row.selected_count || 0,
        upcomingInterviewsCount: (row.interview_count || 0) + (row.shortlisted_count || 0),
        unregisteredPreview: unregisteredRes.records || [],
        recentRegistrations: recentRegsRes.rows.map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          rollNumber: r.roll_number,
          cgpa: Number(r.cgpa || 0),
          createdAt: r.created_at,
        })),
        upcomingInterviews: upcomingInterviewsRes.rows,
        statusBreakdown,
        recentApplications: deptRecentApplications,
      },
    });
  } catch (error) {
    console.error('[GetDepartmentStats Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load department statistics',
    });
  }
};

export const getDepartmentStudents = async (req, res) => {
  try {
    // Strictly enforce req.departmentScope — never trust query.department
    const dept = req.departmentScope;
    const { search, minCgpa, page = 1, limit = 10 } = req.query;

    const filter = {
      role: 'STUDENT',
      department: dept,
    };

    if (minCgpa) {
      filter.cgpa = { $gte: Number(minCgpa) };
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const total = await User.countDocuments(filter);
    const students = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const enriched = await Promise.all(
      students.map(async (st) => {
        const applications = await Application.find({ studentId: st._id })
          .populate('jobId', 'title company')
          .select('jobId status appliedAt');
        return {
          ...st.toObject(),
          applicationsCount: applications.length,
          isSelected: applications.some((a) => a.status === 'Selected'),
          applications,
        };
      })
    );

    return res.status(200).json({
      success: true,
      department: dept,
      data: enriched,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('[GetDepartmentStudents Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load department students',
    });
  }
};

export const getDepartmentDrives = async (req, res) => {
  try {
    const dept = req.departmentScope;
    const jobs = await Job.find({
      'eligibility.departments': { $in: [dept, 'All'] },
    }).sort({ deadline: 1 });

    const countsRes = await query(
      `SELECT a.job_id, COUNT(*)::int AS dept_applicants,
              COUNT(*) FILTER (WHERE a.status = 'Selected')::int AS dept_selected
       FROM applications a
       INNER JOIN users u ON a.student_id = u.id
       WHERE u.department = $1
       GROUP BY a.job_id`,
      [dept]
    );

    const countMap = new Map(countsRes.rows.map((r) => [r.job_id, r]));

    const enrichedJobs = jobs.map((j) => {
      const obj = j.toObject();
      const stats = countMap.get(obj.id) || {};
      return {
        ...obj,
        deptApplicants: stats.dept_applicants || 0,
        deptSelected: stats.dept_selected || 0,
      };
    });

    return res.status(200).json({
      success: true,
      department: dept,
      data: enrichedJobs,
    });
  } catch (error) {
    console.error('[GetDepartmentDrives Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load department drives',
    });
  }
};

export const getDepartmentInterviews = async (req, res) => {
  try {
    const dept = req.departmentScope;
    const apps = await Application.find()
      .populate('studentId', 'name email rollNumber department cgpa phone')
      .populate('jobId', 'title company location salary deadline')
      .sort({ updatedAt: -1 });

    const interviewApps = apps.filter(
      (a) =>
        a.studentId &&
        a.studentId.department === dept &&
        ['Shortlisted', 'Interview', 'Selected'].includes(a.status)
    );

    return res.status(200).json({
      success: true,
      department: dept,
      data: interviewApps,
    });
  } catch (error) {
    console.error('[GetDepartmentInterviews Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load department interviews',
    });
  }
};
