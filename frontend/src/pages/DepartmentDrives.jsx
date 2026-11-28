import React, { useState, useEffect } from 'react';
import api from '../services/api';
import DeptSidebar from '../components/DeptSidebar';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { Briefcase, MapPin, Calendar, Users } from 'lucide-react';
import toast from 'react-hot-toast';

const DepartmentDrives = () => {
  const [drives, setDrives] = useState([]);
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDrives = async () => {
      try {
        setLoading(true);
        const res = await api.get('/department/drives');
        if (res.data.success) {
          setDrives(res.data.data);
          setDepartment(res.data.department || '');
        }
      } catch (err) {
        toast.error('Failed to load eligible drives');
      } finally {
        setLoading(false);
      }
    };
    fetchDrives();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <DeptSidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Eligible Placement Drives
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Active and closed job drives open to {department || 'your department'}
          </p>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading placement drives..." />
        ) : drives.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No Eligible Drives"
            description="No placement drives are currently configured for your department."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {drives.map((job) => (
              <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                    <p className="text-xs font-semibold text-indigo-600">{job.company}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      job.status === 'OPEN'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {job.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-slate-500 mb-4">
                  <span className="flex items-center"><MapPin className="w-3.5 h-3.5 mr-1" /> {job.location}</span>
                  <span className="flex items-center"><Calendar className="w-3.5 h-3.5 mr-1" /> Deadline: {new Date(job.deadline).toLocaleDateString()}</span>
                  <span className="font-bold text-slate-800">{job.salary}</span>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Min CGPA: <strong>{job.eligibility?.minCgpa || 'None'}</strong></span>
                  <span className="inline-flex items-center font-bold text-indigo-600">
                    <Users className="w-3.5 h-3.5 mr-1" /> {job.deptApplicants} Dept Applicants ({job.deptSelected} Selected)
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default DepartmentDrives;
