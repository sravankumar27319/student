import React, { useState, useEffect } from 'react';
import api from '../services/api';
import DeptSidebar from '../components/DeptSidebar';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { CalendarClock } from 'lucide-react';
import toast from 'react-hot-toast';

const DepartmentInterviews = () => {
  const [applications, setApplications] = useState([]);
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInterviews = async () => {
      try {
        setLoading(true);
        const res = await api.get('/department/interviews');
        if (res.data.success) {
          setApplications(res.data.data);
          setDepartment(res.data.department || '');
        }
      } catch (err) {
        toast.error('Failed to load department interview pipeline');
      } finally {
        setLoading(false);
      }
    };
    fetchInterviews();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <DeptSidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Department Interview Pipeline
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Shortlisted, interview-stage, and selected candidates from {department || 'your department'}
          </p>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading interview pipeline..." />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No Active Interviews"
            description="No students in your department are currently shortlisted or scheduled for interviews."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase tracking-wider font-bold">
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Job & Company</th>
                  <th className="py-3.5 px-4">CGPA</th>
                  <th className="py-3.5 px-4 text-center">Stage</th>
                  <th className="py-3.5 px-4 text-right">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{app.studentId?.name}</p>
                      <p className="text-[11px] text-slate-500">{app.studentId?.rollNumber} • {app.studentId?.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-800">{app.jobId?.title}</p>
                      <p className="text-slate-500">{app.jobId?.company}</p>
                    </td>
                    <td className="py-3.5 px-4 font-bold">{app.studentId?.cgpa || 'N/A'}</td>
                    <td className="py-3.5 px-4 text-center">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-500">
                      {new Date(app.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
};

export default DepartmentInterviews;
