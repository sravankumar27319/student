import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import {
  Users,
  Briefcase,
  FileCheck2,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  History,
  Building,
} from 'lucide-react';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedTimelineApp, setSelectedTimelineApp] = useState(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/stats');
      if (res.data.success) {
        setStats(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching admin stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar />
        <div className="ml-64 flex-1 p-8">
          <LoadingSpinner text="Aggregating placement statistics..." />
        </div>
      </div>
    );
  }

  const {
    totalStudents = 0,
    activeJobs = 0,
    totalApplications = 0,
    selectedStudents = 0,
    statusBreakdown = {},
    departmentStats = [],
    recentApplications = [],
  } = stats || {};

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />

      <main className="ml-64 flex-1 p-8 max-w-7xl">
        {/* Top Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Placement Cell Overview
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Campus placement metrics, active job drives, and student recruitment progress
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              to="/admin/jobs"
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors flex items-center"
            >
              <Briefcase className="w-4 h-4 mr-1.5" /> Post New Job
            </Link>
          </div>
        </div>

        {/* 4 Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Students"
            value={totalStudents}
            icon={Users}
            color="indigo"
            subtitle="Registered candidates"
          />
          <StatCard
            title="Active Job Drives"
            value={activeJobs}
            icon={Briefcase}
            color="cyan"
            subtitle="Open for applications"
          />
          <StatCard
            title="Total Applications"
            value={totalApplications}
            icon={FileCheck2}
            color="violet"
            subtitle="Submissions logged"
          />
          <StatCard
            title="Selected Students"
            value={selectedStudents}
            icon={CheckCircle2}
            color="green"
            subtitle="Offers released"
          />
        </div>

        {/* Status Distribution & Department Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Status Breakdown (1 Col) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center">
              <TrendingUp className="w-4 h-4 mr-2 text-indigo-600" />
              Application Funnel
            </h3>

            <div className="space-y-3">
              {Object.entries(statusBreakdown).map(([statusName, count]) => {
                const percentage =
                  totalApplications > 0
                    ? Math.round((count / totalApplications) * 100)
                    : 0;

                return (
                  <div key={statusName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <StatusBadge status={statusName} />
                      <span className="font-bold text-slate-700">
                        {count} <span className="text-slate-400 font-normal">({percentage}%)</span>
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Department Placement Distribution (2 Cols) */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center">
                <Building className="w-4 h-4 mr-2 text-indigo-600" />
                Department Student Distribution
              </h3>
              <Link
                to="/admin/students"
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center"
              >
                View Directory &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {departmentStats.map((dept) => (
                <div
                  key={dept._id}
                  className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between"
                >
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">{dept._id}</h4>
                    <p className="text-[11px] text-slate-500">Registered candidates</p>
                  </div>
                  <span className="text-lg font-extrabold text-indigo-600 bg-white px-3 py-1 rounded-lg border border-slate-200">
                    {dept.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Applications Section */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Recent Application Submissions
            </h3>
            <Link
              to="/admin/applications"
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center"
            >
              All Applications ({totalApplications}) <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Job Role & Company</th>
                  <th className="py-3 px-4">Applied Date</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Timeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {recentApplications.map((app) => (
                  <tr key={app._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{app.studentId?.name || 'Student'}</p>
                      <p className="text-[11px] text-slate-500">
                        {app.studentId?.rollNumber} • {app.studentId?.department}
                      </p>
                    </td>

                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-800">{app.jobId?.title || 'Job'}</p>
                      <p className="text-slate-500">{app.jobId?.company}</p>
                    </td>

                    <td className="py-3 px-4 text-slate-500">
                      {new Date(app.appliedAt).toLocaleDateString()}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <StatusBadge status={app.status} />
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTimelineApp(app)}
                        className="inline-flex items-center text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors"
                      >
                        <History className="w-3.5 h-3.5 mr-1" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Timeline Modal */}
      <Modal
        isOpen={!!selectedTimelineApp}
        onClose={() => setSelectedTimelineApp(null)}
        title="Application Status History"
      >
        {selectedTimelineApp && (
          <div>
            <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <h4 className="text-base font-bold text-slate-900">
                {selectedTimelineApp.jobId?.title}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedTimelineApp.jobId?.company} • Student:{' '}
                {selectedTimelineApp.studentId?.name}
              </p>
            </div>

            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {selectedTimelineApp.statusHistory?.map((step, idx) => (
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

export default AdminDashboard;
