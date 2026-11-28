import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { emailService } from '../services/emailService.js';

export const applyForJob = async (req, res) => {
  try {
    const { jobId } = req.body;
    const studentId = req.user._id;

    if (!jobId) {
      return res.status(400).json({
        success: false,
        message: 'Job ID is required',
      });
    }

    // 1. Check Job Existence & Deadline
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job posting not found',
      });
    }

    if (job.status !== 'OPEN') {
      return res.status(400).json({
        success: false,
        message: 'Applications for this job are currently closed',
      });
    }

    if (new Date(job.deadline) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'The deadline to apply for this job has expired',
      });
    }

    // 2. Fetch fresh Student Profile
    const student = await User.findById(studentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student account not found',
      });
    }

    // Verify resume exists
    if (!student.resume || !student.resume.filename) {
      return res.status(400).json({
        success: false,
        message: 'Please upload your resume in your profile before applying for jobs',
      });
    }

    // 3. Verify Eligibility (CGPA & Department)
    if (job.eligibility) {
      if (job.eligibility.minCgpa && Number(student.cgpa || 0) < job.eligibility.minCgpa) {
        return res.status(400).json({
          success: false,
          message: `Ineligible: Your CGPA (${student.cgpa || 0}) is below the required ${job.eligibility.minCgpa}`,
        });
      }

      if (
        job.eligibility.departments &&
        job.eligibility.departments.length > 0 &&
        !job.eligibility.departments.includes('All') &&
        (!student.department || !job.eligibility.departments.includes(student.department))
      ) {
        return res.status(400).json({
          success: false,
          message: `Ineligible: Job is restricted to departments: ${job.eligibility.departments.join(', ')}`,
        });
      }
    }

    // 4. Check for duplicate application
    const existingApplication = await Application.findOne({
      studentId,
      jobId,
    });

    if (existingApplication) {
      return res.status(400).json({
        success: false,
        message: 'You have already submitted an application for this position',
      });
    }

    // 5. Create Application Snapshot
    const application = await Application.create({
      studentId,
      jobId,
      resume: {
        filename: student.resume.filename,
        originalName: student.resume.originalName,
        url: student.resume.url,
        mimeType: student.resume.mimeType || 'application/pdf',
      },
      status: 'Applied',
      statusHistory: [
        {
          status: 'Applied',
          date: new Date(),
          remarks: 'Application submitted successfully',
        },
      ],
      appliedAt: new Date(),
    });

    // 6. Asynchronous Notification Email
    emailService.sendApplicationSubmittedEmail(student, job, application);

    return res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: application,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate application: You have already applied for this job',
      });
    }
    console.error('[ApplyForJob Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error submitting application',
    });
  }
};

export const getMyApplications = async (req, res) => {
  try {
    const applications = await Application.find({ studentId: req.user._id })
      .populate('jobId')
      .sort({ appliedAt: -1 });

    return res.status(200).json({
      success: true,
      data: applications,
    });
  } catch (error) {
    console.error('[GetMyApplications Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching your applications',
    });
  }
};

export const getApplicationById = async (req, res) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate('studentId', 'name email phone college department rollNumber cgpa skills resume')
      .populate('jobId');

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found',
      });
    }

    // Role & department security check
    const isMainAdmin = req.user.role === 'MAIN_ADMIN';
    const isDeptAdmin =
      req.user.role === 'DEPARTMENT_ADMIN' &&
      application.studentId?.department === req.user.department;
    const isOwner = application.studentId?._id?.toString() === req.user._id.toString();

    if (!isMainAdmin && !isDeptAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this application',
      });
    }

    return res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    console.error('[GetApplicationById Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching application details',
    });
  }
};

export const getAllApplications = async (req, res) => {
  try {
    const { jobId, status, department, search, page = 1, limit = 15 } = req.query;
    // Derive department scope from authenticated DEPARTMENT_ADMIN (never trust query param)
    const effectiveDepartment = req.departmentScope || department;

    const query = {};
    if (jobId) query.jobId = jobId;
    if (status) query.status = status;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 15);
    const skip = (pageNum - 1) * limitNum;

    let applicationsQuery = Application.find(query)
      .populate('studentId', 'name email phone college department rollNumber cgpa skills resume')
      .populate('jobId')
      .sort({ appliedAt: -1 });

    let applications = await applicationsQuery;

    // Filter by student search or department if requested in query or enforced by scope
    if (search || effectiveDepartment) {
      applications = applications.filter((app) => {
        if (!app.studentId) return false;
        const matchesSearch = !search || 
          app.studentId.name?.toLowerCase().includes(search.toLowerCase()) ||
          app.studentId.rollNumber?.toLowerCase().includes(search.toLowerCase()) ||
          app.studentId.email?.toLowerCase().includes(search.toLowerCase()) ||
          app.jobId?.title?.toLowerCase().includes(search.toLowerCase()) ||
          app.jobId?.company?.toLowerCase().includes(search.toLowerCase());
        
        const matchesDept = !effectiveDepartment || app.studentId.department === effectiveDepartment;
        return matchesSearch && matchesDept;
      });
    }

    const total = applications.length;
    const paginatedApps = applications.slice(skip, skip + limitNum);

    return res.status(200).json({
      success: true,
      data: paginatedApps,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('[GetAllApplications Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching applications',
    });
  }
};

export const updateApplicationStatus = async (req, res) => {
  try {
    const { status, remarks = '' } = req.body;
    const allowedStatuses = [
      'Applied',
      'Under Review',
      'Shortlisted',
      'Interview',
      'Selected',
      'Rejected',
      'Withdrawn',
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${allowedStatuses.join(', ')}`,
      });
    }

    const application = await Application.findById(req.params.id)
      .populate('studentId')
      .populate('jobId');

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found',
      });
    }

    if (
      req.departmentScope &&
      application.studentId?.department !== req.departmentScope
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update applications outside your assigned department',
      });
    }

    // Push new status to history
    const previousStatus = application.status;
    application.status = status;
    application.statusHistory.push({
      status,
      date: new Date(),
      remarks: remarks || `Status updated to ${status}`,
    });

    await application.save();

    await AuditLog.record({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'UPDATE_APPLICATION_STATUS',
      targetType: 'APPLICATION',
      targetId: application.id,
      department: application.studentId?.department || '',
      details: { previousStatus, newStatus: status, remarks },
      ipAddress: req.ip,
    });

    // Trigger status update email
    if (application.studentId && application.jobId) {
      emailService.sendStatusUpdatedEmail(
        application.studentId,
        application.jobId,
        status,
        remarks
      );
    }

    return res.status(200).json({
      success: true,
      message: `Application status updated to ${status}`,
      data: application,
    });
  } catch (error) {
    console.error('[UpdateApplicationStatus Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error updating application status',
    });
  }
};
