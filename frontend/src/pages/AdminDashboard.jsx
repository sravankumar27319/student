import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import {
  Users,
  UserCheck,
  UserX,
  Percent,
  Building2,
  Briefcase,
  CalendarClock,
  ArrowRight,
  Activity,
  BarChart3,
} from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/admin/stats');
      if (res.data.success) {
        setStats(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Main Admin dashboard');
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
        <Sidebar />
        <div className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 w-full">
          <LoadingSpinner text="Loading college-wide placement analytics..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar />
        <div className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 w-full">
          <ErrorMessage message={error} onRetry={fetchStats} />
        </div>
      </div>
    );
  }

  const {
    totalRoster = 0,
    registeredStudents = 0,
    unregisteredStudents = 0,
    registrationPercentage = 0,
    totalDepartments = 0,
    activeJobs = 0,
    upcomingInterviewsCount = 0,
    departmentComparison = [],
    upcomingInterviews = [],
    recentAuditLogs = [],
    statusBreakdown = {},
  } = stats || {};

  const deptBarData = {
    labels: departmentComparison.map((d) => d.departmentCode || d.department),
    datasets: [
      {
        label: 'Registered',
        data: departmentComparison.map((d) => d.registeredCount),
        backgroundColor: '#4f46e5',
        borderRadius: 6,
      },
      {
        label: 'Unregistered',
        data: departmentComparison.map((d) => d.unregisteredCount),
        backgroundColor: '#f59e0b',
        borderRadius: 6,
      },
    ],
  };

  const regDoughnutData = {
    labels: ['Registered', 'Unregistered'],
    datasets: [
      {
        data: [registeredStudents, unregisteredStudents],
        backgroundColor: ['#4f46e5', '#e2e8f0'],
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Main Admin Dashboard
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              College-wide roster coverage, department performance, drives, and audit activity
            </p>
          </div>
          <div className="flex items-center space-x-2.5">
            <Link
              to="/admin/roster"
              className="px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl shadow-sm"
            >
              Student Roster
            </Link>
            <Link
              to="/admin/jobs"
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center"
            >
              <Briefcase className="w-4 h-4 mr-1.5" /> Post New Drive
            </Link>
          </div>
        </div>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
          <StatCard title="Official Roster" value={totalRoster} icon={Users} color="indigo" subtitle="Across all departments" />
          <StatCard title="Registered" value={registeredStudents} icon={UserCheck} color="green" subtitle="Active student accounts" />
          <StatCard title="Not Registered" value={unregisteredStudents} icon={UserX} color="amber" subtitle="Pending onboarding" />
          <StatCard title="Registration %" value={`${registrationPercentage}%`} icon={Percent} color="violet" subtitle="College-wide coverage" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
          <StatCard title="Departments" value={totalDepartments} icon={Building2} color="indigo" subtitle="Academic units" />
          <StatCard title="Active Drives" value={activeJobs} icon={Briefcase} color="cyan" subtitle="Open job postings" />
          <StatCard title="Upcoming Interviews" value={upcomingInterviewsCount} icon={CalendarClock} color="violet" subtitle="Shortlisted & Interview stage" />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center">
                <BarChart3 className="w-4 h-4 mr-2 text-indigo-600" />
                Department Registration Progress
              </h3>
              <Link to="/admin/roster" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
                Drill into Roster →
              </Link>
            </div>
            {departmentComparison.length === 0 ? (
              <p className="text-xs text-slate-500 py-12 text-center">No department data available yet.</p>
            ) : (
              <div className="h-64">
                <Bar
                  data={deptBarData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } } },
                    scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } },
                  }}
                />
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4">
              Registration Analytics
            </h3>
            {totalRoster === 0 ? (
              <p className="text-xs text-slate-500 py-12 text-center">Import official student rosters to view registration analytics.</p>
            ) : (
              <div className="h-48 flex items-center justify-center">
                <Doughnut
                  data={regDoughnutData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '68%',
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
                  }}
                />
              </div>
            )}
            <div className="pt-4 border-t border-slate-100 flex justify-between text-xs text-slate-600">
              <span>Selected Offers: <strong className="text-emerald-600">{statusBreakdown.Selected || 0}</strong></span>
              <span>In Review: <strong className="text-indigo-600">{statusBreakdown['Under Review'] || 0}</strong></span>
            </div>
          </div>
        </div>

        {/* Department Comparison Table */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-8">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Department Comparison
            </h3>
            <Link to="/admin/departments" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center">
              Manage Departments <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4 text-center">Roster</th>
                  <th className="py-3 px-4 text-center">Registered</th>
                  <th className="py-3 px-4 text-center">Unregistered</th>
                  <th className="py-3 px-4 text-center">Reg %</th>
                  <th className="py-3 px-4 text-center">Applications</th>
                  <th className="py-3 px-4 text-center">Selected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {departmentComparison.map((d) => (
                  <tr key={d.departmentId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900">{d.department}</span>
                      <span className="ml-2 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                        {d.departmentCode}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold">{d.totalRoster}</td>
                    <td className="py-3 px-4 text-center text-emerald-700 font-bold">{d.registeredCount}</td>
                    <td className="py-3 px-4 text-center text-amber-700 font-bold">{d.unregisteredCount}</td>
                    <td className="py-3 px-4 text-center font-bold text-indigo-600">{d.registrationPercentage}%</td>
                    <td className="py-3 px-4 text-center">{d.applicationsCount}</td>
                    <td className="py-3 px-4 text-center font-bold text-emerald-600">{d.selectedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upcoming Interviews & Recent Admin Activities */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center">
                <CalendarClock className="w-4 h-4 mr-2 text-indigo-600" />
                Upcoming Interviews
              </h3>
              <Link to="/admin/applications" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
                View All →
              </Link>
            </div>
            {upcomingInterviews.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No candidates currently in interview stage.</p>
            ) : (
              <div className="space-y-3">
                {upcomingInterviews.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{item.student_name} <span className="text-slate-400 font-normal">({item.roll_number})</span></p>
                      <p className="text-slate-500">{item.job_title} • {item.company} • {item.department}</p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center">
              <Activity className="w-4 h-4 mr-2 text-indigo-600" />
              Recent Admin Activities
            </h3>
            {recentAuditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No recent administrative audit events.</p>
            ) : (
              <div className="space-y-3">
                {recentAuditLogs.map((log) => (
                  <div key={log.id} className="flex items-start justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50 text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{log.action.replace(/_/g, ' ')}</p>
                      <p className="text-slate-500">
                        By {log.actorName} {log.department ? `• ${log.department}` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleDateString()}
                    </span>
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

export default AdminDashboard;
