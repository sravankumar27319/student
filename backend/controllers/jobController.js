import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';

export const getJobs = async (req, res) => {
  try {
    const {
      search,
      location,
      employmentType,
      department,
      skills,
      status,
      sortBy = 'deadline',
      order = 'asc',
      page = 1,
      limit = 10,
    } = req.query;

    const query = {};

    // Filter by search keyword (title, company, description)
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    // Role specific default filtering
    if (req.user && req.user.role === 'STUDENT') {
      // Students default to open jobs unless specified
      if (!status) {
        query.status = 'OPEN';
      } else {
        query.status = status;
      }
    } else if (status) {
      query.status = status;
    }

    if (location) {
      query.location = { $regex: location, $options: 'i' };
    }

    if (employmentType) {
      query.employmentType = employmentType;
    }

    if (department) {
      query['eligibility.departments'] = { $in: [department, 'All'] };
    }

    if (skills) {
      const skillsArray = Array.isArray(skills)
        ? skills
        : skills.split(',').map((s) => s.trim());
      query.skills = { $in: skillsArray.map((s) => new RegExp(s, 'i')) };
    }

    const sortOptions = {};
    if (sortBy === 'deadline') {
      sortOptions.deadline = order === 'desc' ? -1 : 1;
    } else if (sortBy === 'createdAt') {
      sortOptions.createdAt = order === 'desc' ? -1 : 1;
    } else if (sortBy === 'title') {
      sortOptions.title = order === 'desc' ? -1 : 1;
    } else {
      sortOptions.createdAt = -1;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const totalJobs = await Job.countDocuments(query);
    const jobs = await Job.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum)
      .populate('createdBy', 'name email');

    // If student user is logged in, attach student application status and eligibility status for each job
    let enrichedJobs = jobs.map((job) => job.toObject());

    if (req.user && req.user.role === 'STUDENT') {
      const userApplications = await Application.find({
        studentId: req.user._id,
      }).select('jobId status appliedAt');

      const appMap = new Map(
        userApplications.map((app) => [app.jobId.toString(), app])
      );

      enrichedJobs = enrichedJobs.map((job) => {
        const studentApp = appMap.get(job._id.toString());
        const isExpired = new Date(job.deadline) < new Date();
        const meetsCgpa =
          !job.eligibility?.minCgpa ||
          (req.user.cgpa && req.user.cgpa >= job.eligibility.minCgpa);
        const meetsDept =
          !job.eligibility?.departments ||
          job.eligibility.departments.length === 0 ||
          job.eligibility.departments.includes('All') ||
          (req.user.department &&
            job.eligibility.departments.includes(req.user.department));

        const isEligible = meetsCgpa && meetsDept;

        return {
          ...job,
          applied: !!studentApp,
          applicationStatus: studentApp ? studentApp.status : null,
          applicationId: studentApp ? studentApp._id : null,
          isExpired,
          isEligible,
          eligibilityReason: !meetsCgpa
            ? `CGPA requirement not met (Required: ${job.eligibility.minCgpa}, Yours: ${req.user.cgpa || 0})`
            : !meetsDept
            ? `Department not eligible (Allowed: ${job.eligibility.departments.join(', ')}, Yours: ${req.user.department || 'None'})`
            : 'Eligible',
        };
      });
    }

    return res.status(200).json({
      success: true,
      data: enrichedJobs,
      pagination: {
        total: totalJobs,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(totalJobs / limitNum),
      },
    });
  } catch (error) {
    console.error('[GetJobs Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching jobs',
    });
  }
};

export const getJobById = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).populate('createdBy', 'name email');
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job posting not found',
      });
    }

    let jobObj = job.toObject();

    if (req.user && req.user.role === 'STUDENT') {
      const studentApp = await Application.findOne({
        jobId: job._id,
        studentId: req.user._id,
      });

      const isExpired = new Date(job.deadline) < new Date();
      const meetsCgpa =
        !job.eligibility?.minCgpa ||
        (req.user.cgpa && req.user.cgpa >= job.eligibility.minCgpa);
      const meetsDept =
        !job.eligibility?.departments ||
        job.eligibility.departments.length === 0 ||
        job.eligibility.departments.includes('All') ||
        (req.user.department &&
          job.eligibility.departments.includes(req.user.department));

      jobObj = {
        ...jobObj,
        applied: !!studentApp,
        applicationStatus: studentApp ? studentApp.status : null,
        applicationId: studentApp ? studentApp._id : null,
        isExpired,
        isEligible: meetsCgpa && meetsDept,
        eligibilityReason: !meetsCgpa
          ? `CGPA requirement not met (Min: ${job.eligibility.minCgpa}, Yours: ${req.user.cgpa || 0})`
          : !meetsDept
          ? `Department not eligible (Allowed: ${job.eligibility.departments.join(', ')}, Yours: ${req.user.department || 'None'})`
          : 'Eligible',
      };
    }

    return res.status(200).json({
      success: true,
      data: jobObj,
    });
  } catch (error) {
    console.error('[GetJobById Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error fetching job details',
    });
  }
};

export const createJob = async (req, res) => {
  try {
    const {
      title,
      company,
      description,
      location,
      employmentType,
      skills,
      eligibility,
      salary,
      deadline,
      status = 'OPEN',
    } = req.body;

    if (!title || !company || !description || !location || !salary || !deadline) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required job fields',
      });
    }

    const job = await Job.create({
      title,
      company,
      description,
      location,
      employmentType: employmentType || 'Full-time',
      skills: Array.isArray(skills)
        ? skills
        : typeof skills === 'string'
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [],
      eligibility: {
        minCgpa: eligibility?.minCgpa ? Number(eligibility.minCgpa) : 0,
        departments: Array.isArray(eligibility?.departments)
          ? eligibility.departments
          : typeof eligibility?.departments === 'string'
          ? eligibility.departments.split(',').map((d) => d.trim()).filter(Boolean)
          : [],
      },
      salary,
      deadline: new Date(deadline),
      status,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Job created successfully',
      data: job,
    });
  } catch (error) {
    console.error('[CreateJob Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error creating job',
    });
  }
};

export const updateJob = async (req, res) => {
  try {
    const {
      title,
      company,
      description,
      location,
      employmentType,
      skills,
      eligibility,
      salary,
      deadline,
      status,
    } = req.body;

    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job posting not found',
      });
    }

    if (title !== undefined) job.title = title;
    if (company !== undefined) job.company = company;
    if (description !== undefined) job.description = description;
    if (location !== undefined) job.location = location;
    if (employmentType !== undefined) job.employmentType = employmentType;
    if (salary !== undefined) job.salary = salary;
    if (deadline !== undefined) job.deadline = new Date(deadline);
    if (status !== undefined) job.status = status;

    if (skills !== undefined) {
      job.skills = Array.isArray(skills)
        ? skills
        : typeof skills === 'string'
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    }

    if (eligibility !== undefined) {
      job.eligibility = {
        minCgpa: eligibility.minCgpa !== undefined ? Number(eligibility.minCgpa) : job.eligibility.minCgpa,
        departments: Array.isArray(eligibility.departments)
          ? eligibility.departments
          : typeof eligibility.departments === 'string'
          ? eligibility.departments.split(',').map((d) => d.trim()).filter(Boolean)
          : job.eligibility.departments,
      };
    }

    await job.save();

    return res.status(200).json({
      success: true,
      message: 'Job updated successfully',
      data: job,
    });
  } catch (error) {
    console.error('[UpdateJob Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error updating job',
    });
  }
};

export const deleteJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job posting not found',
      });
    }

    // Delete associated applications
    await Application.deleteMany({ jobId: job._id });
    await job.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Job and associated applications deleted successfully',
    });
  } catch (error) {
    console.error('[DeleteJob Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error deleting job',
    });
  }
};
