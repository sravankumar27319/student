import { User } from '../models/User.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';

export const getAdminStats = async (req, res) => {
  try {
    const totalStudents = await User.countDocuments({ role: 'STUDENT' });
    const totalJobs = await Job.countDocuments();
    const activeJobs = await Job.countDocuments({ status: 'OPEN' });
    const totalApplications = await Application.countDocuments();
    const selectedStudents = await Application.countDocuments({ status: 'Selected' });

    // Status breakdown
    const statusCounts = await Application.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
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

    // Department placement distribution
    const departmentStats = await User.aggregate([
      { $match: { role: 'STUDENT', department: { $ne: '' } } },
      {
        $group: {
          _id: '$department',
          total: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    // Recent 5 applications
    const recentApplications = await Application.find()
      .populate('studentId', 'name email rollNumber department')
      .populate('jobId', 'title company salary')
      .sort({ appliedAt: -1 })
      .limit(6);

    return res.status(200).json({
      success: true,
      data: {
        totalStudents,
        totalJobs,
        activeJobs,
        totalApplications,
        selectedStudents,
        statusBreakdown: statusMap,
        departmentStats,
        recentApplications,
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

    // Fetch application summary for each student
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
