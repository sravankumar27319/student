import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Navbar from '../components/Navbar';
import JobCard from '../components/JobCard';
import SearchBar from '../components/SearchBar';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { Filter, SlidersHorizontal, ArrowUpDown, CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const Jobs = () => {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [department, setDepartment] = useState('');
  const [sortBy, setSortBy] = useState('deadline');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1, limit: 9 });

  // Quick apply modal state
  const [applyingJob, setApplyingJob] = useState(null);
  const [submittingApply, setSubmittingApply] = useState(false);

  useEffect(() => {
    fetchJobs();
  }, [search, employmentType, department, sortBy, page]);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page,
        limit: 9,
        sortBy,
        status: 'OPEN',
      });

      if (search) params.append('search', search);
      if (employmentType) params.append('employmentType', employmentType);
      if (department) params.append('department', department);

      const res = await api.get(`/jobs?${params.toString()}`);
      if (res.data.success) {
        setJobs(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error('Error fetching jobs:', err);
      toast.error('Failed to load jobs');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyConfirm = async () => {
    if (!applyingJob) return;

    if (!user?.resume?.filename) {
      toast.error('Please upload your resume in your profile before applying!');
      return;
    }

    try {
      setSubmittingApply(true);
      const res = await api.post('/applications', { jobId: applyingJob._id });
      if (res.data.success) {
        toast.success(`Application submitted for ${applyingJob.title}!`);
        setApplyingJob(null);
        fetchJobs(); // refresh list to show applied state
      }
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to submit application';
      toast.error(msg);
    } finally {
      setSubmittingApply(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Explore Campus Drives
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Find open positions matching your department, skills, and eligibility
            </p>
          </div>
        </div>

        {/* Filter & Search Bar Row */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <SearchBar
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Search by role title, company, or skills..."
              />
            </div>

            <div>
              <select
                value={employmentType}
                onChange={(e) => {
                  setEmploymentType(e.target.value);
                  setPage(1);
                }}
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
              >
                <option value="">All Employment Types</option>
                <option value="Full-time">Full-time</option>
                <option value="Internship">Internship</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
              </select>
            </div>

            <div>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
              >
                <option value="deadline">Sort by: Deadline (Soonest)</option>
                <option value="createdAt">Sort by: Newly Posted</option>
                <option value="title">Sort by: Role Title (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Jobs Grid */}
        {loading ? (
          <LoadingSpinner text="Searching available opportunities..." />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No matching job drives found"
            description="Try changing your search terms or clearing your filters."
            actionLabel="Reset Search"
            onAction={() => {
              setSearch('');
              setEmploymentType('');
              setDepartment('');
            }}
          />
        ) : (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {jobs.map((job) => (
                <JobCard
                  key={job._id}
                  job={job}
                  onQuickApply={(j) => setApplyingJob(j)}
                />
              ))}
            </div>

            <Pagination
              currentPage={page}
              totalPages={pagination.pages}
              onPageChange={(newPage) => setPage(newPage)}
              totalItems={pagination.total}
              limit={pagination.limit}
            />
          </div>
        )}
      </main>

      {/* Confirm Apply Modal */}
      <Modal
        isOpen={!!applyingJob}
        onClose={() => setApplyingJob(null)}
        title="Confirm Application"
      >
        {applyingJob && (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <h4 className="text-base font-bold text-slate-900">{applyingJob.title}</h4>
              <p className="text-xs text-slate-600 mt-0.5">
                {applyingJob.company} • {applyingJob.location} • {applyingJob.salary}
              </p>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <p className="flex items-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 mr-2 flex-shrink-0" />
                Your profile CGPA ({user?.cgpa || 0}) meets the requirement (
                {applyingJob.eligibility?.minCgpa || 0}).
              </p>
              <p className="flex items-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 mr-2 flex-shrink-0" />
                Resume on file:{' '}
                <strong className="text-slate-800 ml-1">
                  {user?.resume?.originalName || 'Uploaded Resume'}
                </strong>
              </p>
            </div>

            <p className="text-xs text-slate-500 bg-indigo-50/70 p-3 rounded-lg border border-indigo-100">
              By submitting, your full academic record and resume will be forwarded to the campus
              recruitment coordinator and hiring company. An email confirmation will be sent.
            </p>

            <div className="flex justify-end space-x-3 pt-3">
              <button
                type="button"
                onClick={() => setApplyingJob(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyConfirm}
                disabled={submittingApply}
                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-colors disabled:opacity-50"
              >
                {submittingApply ? 'Submitting Application...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Jobs;
