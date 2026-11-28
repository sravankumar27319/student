import { query } from '../config/db.js';
import { User } from '../models/User.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Department } from '../models/Department.js';
import { AuditLog } from '../models/AuditLog.js';
import { Roster } from '../models/Roster.js';

export const getAdminStats = async (req, res) => {
  try {
    const [
      totalStudents,
      totalDepartmentAdmins,
      departments,
      totalJobs,
      activeJobs,
      totalApplications,
      selectedStudents,
      rosterStats,
      statusCounts,
      recentAuditLogs,
    ] = await Promise.all([
      User.countDocuments({ role: 'STUDENT' }),
      User.countDocuments({ role: 'DEPARTMENT_ADMIN' }),
      Department.findAll(),
      Job.countDocuments(),
      Job.countDocuments({ status: 'OPEN' }),
      Application.countDocuments(),
      Application.countDocuments({ status: 'Selected' }),
      Roster.getRegistrationStats('All'),
      Application.aggregate(),
      AuditLog.findRecent({ limit: 8 }),
    ]);

    const statusMap = {
      Applied: 0,
      'Under Review': 0,
      Shortlisted: 0,
      Interview: 0,
      Selected: 0,
      Rejected: 0,
      Withdrawn: 0,
    };

    statusCounts.forEach((sc) => {
      if (sc._id) {
        statusMap[sc._id] = sc.count;
      }
    });

    const deptAppRes = await query(`
      SELECT
        u.department,
        COUNT(a.id)::int AS applications_count,
        COUNT(a.id) FILTER (WHERE a.status = 'Selected')::int AS selected_count
      FROM applications a
      INNER JOIN users u ON a.student_id = u.id
      WHERE u.role = 'STUDENT' AND u.department != ''
      GROUP BY u.department
    `);
    const appByDept = new Map(deptAppRes.rows.map((r) => [r.department.toLowerCase(), r]));

    const departmentComparison = (rosterStats.byDepartment || []).map((d) => {
      const appStats = appByDept.get(d.department.toLowerCase()) || {};
      const deptMeta = departments.find((dm) => dm.id === d.departmentId) || {};
      return {
        ...d,
        adminCount: deptMeta.adminCount || 0,
        applicationsCount: appStats.applications_count || 0,
        selectedCount: appStats.selected_count || 0,
      };
    });

    const recentApplications = await Application.find()
      .populate('studentId', 'name email rollNumber department')
      .populate('jobId', 'title company salary')
      .sort({ appliedAt: -1 })
      .limit(6);

    const upcomingInterviewsRes = await query(`
      SELECT
        a.id,
        a.status,
        a.updated_at,
        u.name AS student_name,
        u.roll_number,
        u.department,
        j.title AS job_title,
        j.company,
        j.deadline
      FROM applications a
      INNER JOIN users u ON a.student_id = u.id
      INNER JOIN jobs j ON a.job_id = j.id
      WHERE a.status IN ('Interview', 'Shortlisted')
      ORDER BY a.updated_at DESC
      LIMIT 6
    `);

    return res.status(200).json({
      success: true,
      data: {
        totalStudents,
        totalDepartmentAdmins,
        totalDepartments: departments.length,
        totalJobs,
        activeJobs,
        totalApplications,
        selectedStudents,
        totalRoster: rosterStats.totalRoster,
        registeredStudents: rosterStats.registeredCount,
        unregisteredStudents: rosterStats.unregisteredCount,
        registrationPercentage: rosterStats.registrationPercentage,
        upcomingInterviewsCount: (statusMap.Interview || 0) + (statusMap.Shortlisted || 0),
        upcomingInterviews: upcomingInterviewsRes.rows,
        statusBreakdown: statusMap,
        departmentComparison,
        recentApplications,
        recentAuditLogs,
      },
    });
  } catch (error) {
    console.error('[GetAdminStats Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error generating admin statistics',
    });
  }
};

export const getAdminStudents = async (req, res) => {
  try {
    const { department, search, minCgpa, page = 1, limit = 10 } = req.query;

    const query = { role: 'STUDENT' };

    if (department && department !== 'All') {
      query.department = department;
    }

    if (minCgpa) {
      query.cgpa = { $gte: Number(minCgpa) };
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } },
        { college: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const total = await User.countDocuments(query);
    const students = await User.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const enrichedStudents = await Promise.all(
      students.map(async (st) => {
        const applications = await Application.find({ studentId: st._id })
          .populate('jobId', 'title company')
          .select('jobId status appliedAt');

        const isSelected = applications.some((a) => a.status === 'Selected');

        return {
          ...st.toObject(),
          applicationsCount: applications.length,
          isSelected,
          applications,
        };
      })
    );

    return res.status(200).json({
      success: true,
      data: enrichedStudents,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('[GetAdminStudents Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching students list',
    });
  }
};

export const getDepartments = async (req, res) => {
  try {
    const [departments, rosterStats, admins] = await Promise.all([
      Department.findAll(),
      Roster.getRegistrationStats('All'),
      User.find({ role: 'DEPARTMENT_ADMIN' }),
    ]);

    const rosterMap = new Map(
      (rosterStats.byDepartment || []).map((r) => [r.departmentId, r])
    );

    const enriched = departments.map((d) => {
      const rStat = rosterMap.get(d.id) || {};
      const deptAdmins = admins
        .filter((a) => a.departmentId === d.id || a.department.toLowerCase() === d.name.toLowerCase())
        .map((a) => ({ id: a.id, name: a.name, email: a.email, isActive: a.isActive }));
      return {
        ...d,
        totalRoster: rStat.totalRoster || 0,
        registeredCount: rStat.registeredCount || 0,
        unregisteredCount: rStat.unregisteredCount || 0,
        registrationPercentage: rStat.registrationPercentage || 0,
        assignedAdmins: deptAdmins,
      };
    });

    return res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (error) {
    console.error('[GetDepartments Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch departments',
    });
  }
};

export const createDepartment = async (req, res) => {
  try {
    const { name, code, description = '' } = req.body;
    if (!name || !name.trim() || !code || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Department name and code are required',
      });
    }

    const existing = await Department.findByName(name);
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A department with this name already exists',
      });
    }

    const department = await Department.create({ name, code, description });

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'CREATE_DEPARTMENT',
      targetType: 'DEPARTMENT',
      targetId: department.id,
      department: department.name,
      details: { name: department.name, code: department.code },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: 'Department created successfully',
      data: department,
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: 'Department name or code already exists',
      });
    }
    console.error('[CreateDepartment Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create department',
    });
  }
};

export const updateDepartment = async (req, res) => {
  try {
    const { name, code, description } = req.body;
    const existing = await Department.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Department not found',
      });
    }

    const updated = await Department.update(req.params.id, { name, code, description });

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'UPDATE_DEPARTMENT',
      targetType: 'DEPARTMENT',
      targetId: updated.id,
      department: updated.name,
      details: { previousName: existing.name, newName: updated.name, code: updated.code },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: 'Department updated successfully',
      data: updated,
    });
  } catch (error) {
    console.error('[UpdateDepartment Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update department',
    });
  }
};

export const getDepartmentAdmins = async (req, res) => {
  try {
    const [admins, departments] = await Promise.all([
      User.find({ role: 'DEPARTMENT_ADMIN' }).sort({ createdAt: -1 }),
      Department.findAll(),
    ]);
    const deptById = new Map(departments.map((d) => [d.id, d]));
    const deptByName = new Map(departments.map((d) => [d.name.toLowerCase(), d]));

    return res.status(200).json({
      success: true,
      data: admins.map((a) => {
        const obj = a.toObject();
        const dept = deptById.get(obj.departmentId) || deptByName.get((obj.department || '').toLowerCase());
        return {
          ...obj,
          departmentCode: dept?.code || '',
        };
      }),
    });
  } catch (error) {
    console.error('[GetDepartmentAdmins Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch department admins',
    });
  }
};

export const createDepartmentAdmin = async (req, res) => {
  try {
    const { name, email, password, departmentId, phone = '', college = '' } = req.body;

    if (!name || !name.trim() || !email || !email.trim() || !password || !departmentId) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, and assigned department are required',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    const dept = await Department.findById(departmentId);
    if (!dept) {
      return res.status(404).json({
        success: false,
        message: 'Selected department does not exist',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email address already exists',
      });
    }

    const adminUser = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: 'DEPARTMENT_ADMIN',
      phone: phone.trim(),
      college: college.trim() || req.user.college || '',
      department: dept.name,
      departmentId: dept.id,
      isActive: true,
    });

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'CREATE_DEPARTMENT_ADMIN',
      targetType: 'USER',
      targetId: adminUser.id,
      department: dept.name,
      details: { email: adminUser.email, department: dept.name },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: `Department Admin created for ${dept.name}`,
      data: adminUser.toObject(),
    });
  } catch (error) {
    console.error('[CreateDepartmentAdmin Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create department admin',
    });
  }
};

export const toggleDepartmentAdminStatus = async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target || target.role !== 'DEPARTMENT_ADMIN') {
      return res.status(404).json({
        success: false,
        message: 'Department Admin account not found',
      });
    }

    target.isActive = !target.isActive;
    await target.save();

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: target.isActive ? 'ACTIVATE_DEPARTMENT_ADMIN' : 'DEACTIVATE_DEPARTMENT_ADMIN',
      targetType: 'USER',
      targetId: target.id,
      department: target.department,
      details: { email: target.email, isActive: target.isActive },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Department Admin ${target.isActive ? 'activated' : 'deactivated'}`,
      data: target.toObject(),
    });
  } catch (error) {
    console.error('[ToggleDeptAdminStatus Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update admin status',
    });
  }
};

export const getAuditLogs = async (req, res) => {
  try {
    const logs = await AuditLog.findRecent({ limit: req.query.limit || 50 });
    return res.status(200).json({
      success: true,
      data: logs,
    });
  } catch (error) {
    console.error('[GetAuditLogs Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch audit logs',
    });
  }
};

export const updateDepartmentAdmin = async (req, res) => {
  try {
    const { name, phone, departmentId } = req.body;
    const target = await User.findById(req.params.id);
    if (!target || target.role !== 'DEPARTMENT_ADMIN') {
      return res.status(404).json({
        success: false,
        message: 'Department Admin account not found',
      });
    }

    if (name !== undefined && name.trim()) target.name = name.trim();
    if (phone !== undefined) target.phone = phone.trim();

    if (departmentId) {
      const dept = await Department.findById(departmentId);
      if (!dept) {
        return res.status(404).json({
          success: false,
          message: 'Selected department does not exist',
        });
      }
      target.department = dept.name;
      target.departmentId = dept.id;
    }

    await target.save();

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'UPDATE_DEPARTMENT_ADMIN',
      targetType: 'USER',
      targetId: target.id,
      department: target.department,
      details: { name: target.name, department: target.department },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: 'Department Admin updated successfully',
      data: target.toObject(),
    });
  } catch (error) {
    console.error('[UpdateDeptAdmin Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update department admin',
    });
  }
};

export const resetDepartmentAdminPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long',
      });
    }

    const target = await User.findById(req.params.id).select('+password');
    if (!target || target.role !== 'DEPARTMENT_ADMIN') {
      return res.status(404).json({
        success: false,
        message: 'Department Admin account not found',
      });
    }

    target.password = newPassword;
    await target.save();

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'RESET_DEPARTMENT_ADMIN_PASSWORD',
      targetType: 'USER',
      targetId: target.id,
      department: target.department,
      details: { email: target.email },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      success: true,
      message: `Password reset successfully for ${target.email}`,
    });
  } catch (error) {
    console.error('[ResetDeptAdminPassword Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to reset password',
    });
  }
};

export const getDepartmentAdminActivity = async (req, res) => {
  try {
    const resLogs = await query(
      `SELECT al.*, u.name AS actor_name
       FROM audit_logs al
       LEFT JOIN users u ON al.actor_id = u.id
       WHERE al.actor_id = $1 OR al.target_id = $2
       ORDER BY al.created_at DESC
       LIMIT 20`,
      [req.params.id, req.params.id]
    );
    return res.status(200).json({
      success: true,
      data: resLogs.rows.map((r) => ({
        id: r.id,
        action: r.action,
        actorName: r.actor_name || 'System',
        department: r.department,
        details: r.details || {},
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error('[GetDeptAdminActivity Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch admin activity',
    });
  }
};
