import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Navbar from '../components/Navbar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import {
  FileCheck,
  Award,
  Video,
  CheckCircle,
  Briefcase,
  ArrowRight,
  UploadCloud,
  Clock,
  History,
} from 'lucide-react';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [applications, setApplications] = useState([]);
  const [featuredJobs, setFeaturedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppTimeline, setSelectedAppTimeline] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [appsRes, jobsRes] = await Promise.all([
        api.get('/applications/my'),
        api.get('/jobs?limit=4&status=OPEN'),
      ]);

      if (appsRes.data.success) {
        setApplications(appsRes.data.data);
      }
      if (jobsRes.data.success) {
        setFeaturedJobs(jobsRes.data.data);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Metrics computation
  const totalApplied = applications.length;
  const totalShortlisted = applications.filter((a) => a.status === 'Shortlisted').length;
  const totalInterviews = applications.filter((a) => a.status === 'Interview').length;
  const totalSelected = applications.filter((a) => a.status === 'Selected').length;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-12">
          <LoadingSpinner text="Loading your placement dashboard..." />
        </div>
      </div>
    );
  }

  const hasResume = user?.resume?.filename;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Profile / Resume Banner Warning if resume not uploaded */}
        {!hasResume && (
          <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-900">Your Resume is Missing</h4>
                <p className="text-xs text-amber-700">
                  Upload your resume in your profile to be eligible to apply for active job drives.
                </p>
              </div>
            </div>
            <Link
              to="/profile"
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-colors whitespace-nowrap shadow-sm"
            >
              Upload Resume Now
            </Link>
          </div>
        )}

        {/* Welcome Greeting Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome back, {user?.name || 'Student'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {user?.department} • Roll No: {user?.rollNumber || 'N/A'} • CGPA: {user?.cgpa || '0.0'}
          </p>
        </div>

        {/* Metrics Cards Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <StatCard
            title="Applied"
            value={totalApplied}
            icon={FileCheck}
            color="indigo"
          />
          <StatCard
            title="Shortlisted"
            value={totalShortlisted}
            icon={Award}
            color="violet"
          />
          <StatCard
            title="Interviews"
            value={totalInterviews}
            icon={Video}
            color="cyan"
          />
          <StatCard
            title="Selected"
            value={totalSelected}
            icon={CheckCircle}
            color="green"
          />
        </div>

        {/* Main Content Grid: Recent Applications & Job Recommendations */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Applications (2 Cols) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Recent Applications</h2>
              <Link
                to="/applications"
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center"
              >
                View all ({applications.length}) <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>

            {applications.length === 0 ? (
              <EmptyState
                icon={Briefcase}
                title="No applications yet"
                description="Browse active campus drives and apply to positions matching your profile."
                actionLabel="Explore Jobs"
                onAction={() => (window.location.href = '/jobs')}
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/75 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Position</th>
                      <th className="py-3 px-4">Company</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {applications.slice(0, 5).map((app) => (
                      <tr key={app._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {app.jobId?.title || 'Unknown Role'}
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium">
                          {app.jobId?.company || 'Company'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <StatusBadge status={app.status} />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedAppTimeline(app)}
                            className="inline-flex items-center text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors"
                          >
                            <History className="w-3.5 h-3.5 mr-1" />
                            Timeline
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Featured & Upcoming Jobs Sidebar */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Open Job Drives</h2>
              <Link
                to="/jobs"
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center"
              >
                All Jobs <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>

            <div className="space-y-3">
              {featuredJobs.map((job) => (
                <div
                  key={job._id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-600 uppercase">
                        {job.company}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-1">{job.title}</h4>
                    </div>
                    <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {job.salary}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                    <span className="inline-flex items-center">
                      <Clock className="w-3 h-3 mr-1" />
                      {new Date(job.deadline).toLocaleDateString()}
                    </span>
                    <Link
                      to={`/jobs/${job._id}`}
                      className="font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      View &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Timeline Modal */}
      <Modal
        isOpen={!!selectedAppTimeline}
        onClose={() => setSelectedAppTimeline(null)}
        title="Application Status History"
      >
        {selectedAppTimeline && (
          <div>
            <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <h4 className="text-base font-bold text-slate-900">
                {selectedAppTimeline.jobId?.title}
              </h4>
              <p className="text-xs text-slate-500">
                {selectedAppTimeline.jobId?.company} • Applied on{' '}
                {new Date(selectedAppTimeline.appliedAt).toLocaleDateString()}
              </p>
            </div>

            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {selectedAppTimeline.statusHistory?.map((step, idx) => (
                <div key={idx} className="relative">
                  <div className="absolute -left-6 top-1 w-4 h-4 rounded-full border-2 border-white bg-indigo-600 ring-2 ring-indigo-100" />
                  <div>
                    <div className="flex items-center justify-between">
                      <StatusBadge status={step.status} />
                      <span className="text-[11px] text-slate-400 font-medium">
                        {new Date(step.date).toLocaleString()}
                      </span>
                    </div>
                    {step.remarks && (
                      <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        {step.remarks}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StudentDashboard;
