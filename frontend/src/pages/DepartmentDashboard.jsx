import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import DeptSidebar from '../components/DeptSidebar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import {
  Users,
  UserCheck,
  UserX,
  Percent,
  Briefcase,
  CalendarClock,
  ArrowRight,
  Clock,
} from 'lucide-react';

ChartJS.register(ArcElement, Tooltip, Legend);

const DepartmentDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/department/stats');
      if (res.data.success) setStats(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load department dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex">
        <DeptSidebar />
        <div className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 w-full">
          <LoadingSpinner text="Loading department placement overview..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex">
        <DeptSidebar />
        <div className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 w-full">
          <ErrorMessage message={error} onRetry={fetchStats} />
        </div>
      </div>
    );
  }

  const {
    department = '',
    totalRoster = 0,
    registeredStudents = 0,
    unregisteredStudents = 0,
    registrationPercentage = 0,
    activeDrives = 0,
    upcomingInterviewsCount = 0,
    unregisteredPreview = [],
    recentRegistrations = [],
    upcomingInterviews = [],
    recentApplications = [],
  } = stats || {};

  const doughnutData = {
    labels: ['Registered', 'Unregistered'],
    datasets: [
      {
        data: [registeredStudents, unregisteredStudents],
        backgroundColor: ['#4f46e5', '#f59e0b'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <DeptSidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold mb-2">
              Logged in as: {user?.departmentCode || 'DEPT'} Department Admin
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Department: {department}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Department-scoped student registration, drives, and interview activity
            </p>
          </div>
          <Link
            to="/department/students"
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center"
          >
            <Users className="w-4 h-4 mr-1.5" /> Manage Dept Roster
          </Link>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          <StatCard title="Total Dept Students" value={totalRoster} icon={Users} color="indigo" subtitle="Official roster" />
          <StatCard title="Registered" value={registeredStudents} icon={UserCheck} color="green" subtitle="Portal accounts created" />
          <StatCard title="Not Registered" value={unregisteredStudents} icon={UserX} color="amber" subtitle="Pending registration" />
          <StatCard title="Registration %" value={`${registrationPercentage}%`} icon={Percent} color="violet" subtitle="Department coverage" />
          <StatCard title="Active Drives" value={activeDrives} icon={Briefcase} color="cyan" subtitle="Eligible for department" />
          <StatCard title="Upcoming Interviews" value={upcomingInterviewsCount} icon={CalendarClock} color="indigo" subtitle="Shortlisted & Interview" />
        </div>

        {/* Registration Progress + Unregistered Preview + Recent Registrations */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4">
              Registration Progress
            </h3>
            {totalRoster === 0 ? (
              <p className="text-xs text-slate-500 py-10 text-center">Import your department roster to track progress.</p>
            ) : (
              <>
                <div className="h-44 flex items-center justify-center mb-4">
                  <Doughnut
                    data={doughnutData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      cutout: '68%',
                      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
                    }}
                  />
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${registrationPercentage}%` }} />
                </div>
                <p className="text-xs text-slate-500 mt-2 text-center">
                  <strong>{registeredStudents}</strong> of <strong>{totalRoster}</strong> students registered ({registrationPercentage}%)
                </p>
              </>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Unregistered Preview
              </h3>
              <Link to="/department/students" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
                View All →
              </Link>
            </div>
            {unregisteredPreview.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No unregistered students in roster.</p>
            ) : (
              <div className="space-y-2.5">
                {unregisteredPreview.map((st) => (
                  <div key={st.id} className="p-2.5 rounded-xl border border-amber-100 bg-amber-50/50 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{st.studentName}</p>
                      <p className="text-[11px] text-slate-500">{st.rollNumber} • Sec {st.section}</p>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      <Clock className="w-3 h-3 mr-1" /> Pending
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4 pb-2 border-b border-slate-100">
              Recent Registrations
            </h3>
            {recentRegistrations.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No registered students in {department} yet.</p>
            ) : (
              <div className="space-y-2.5">
                {recentRegistrations.map((st) => (
                  <div key={st.id} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{st.name}</p>
                      <p className="text-[11px] text-slate-500">{st.rollNumber || st.email}</p>
                    </div>
                    <span className="text-[11px] font-bold text-indigo-600">CGPA {st.cgpa || 'N/A'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Interviews & Department Placement Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Upcoming Interviews
              </h3>
              <Link to="/department/interviews" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center">
                Pipeline <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>
            {upcomingInterviews.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No {department} students in interview stage.</p>
            ) : (
              <div className="space-y-3">
                {upcomingInterviews.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{item.student_name}</p>
                      <p className="text-slate-500">{item.job_title} • {item.company}</p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4 pb-2 border-b border-slate-100">
              Department Placement Activity
            </h3>
            {recentApplications.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No recent placement activity for {department}.</p>
            ) : (
              <div className="space-y-3">
                {recentApplications.map((app) => (
                  <div key={app._id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{app.studentId?.name}</p>
                      <p className="text-slate-500">{app.jobId?.title} • {app.jobId?.company}</p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default DepartmentDashboard;
