import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import JobTable from '../components/JobTable';
import SearchBar from '../components/SearchBar';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { Plus, Briefcase, Trash2, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';

const initialJobForm = {
  title: '',
  company: '',
  description: '',
  location: '',
  employmentType: 'Full-time',
  skills: '',
  eligibility: {
    minCgpa: 7.0,
    departments: 'All',
  },
  salary: '',
  deadline: '',
  status: 'OPEN',
};

const ManageJobs = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1, limit: 10 });

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [formData, setFormData] = useState(initialJobForm);
  const [submitting, setSubmitting] = useState(false);

  // Delete modal
  const [deletingJob, setDeletingJob] = useState(null);

  useEffect(() => {
    fetchJobs();
  }, [search, page]);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page,
        limit: 10,
      });
      if (search) params.append('search', search);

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

  const handleOpenAddModal = () => {
    setEditingJob(null);
    setFormData(initialJobForm);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (job) => {
    setEditingJob(job);
    setFormData({
      title: job.title || '',
      company: job.company || '',
      description: job.description || '',
      location: job.location || '',
      employmentType: job.employmentType || 'Full-time',
      skills: job.skills ? job.skills.join(', ') : '',
      eligibility: {
        minCgpa: job.eligibility?.minCgpa || 0,
        departments: job.eligibility?.departments ? job.eligibility.departments.join(', ') : 'All',
      },
      salary: job.salary || '',
      deadline: job.deadline ? new Date(job.deadline).toISOString().split('T')[0] : '',
      status: job.status || 'OPEN',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      ...formData,
      skills: formData.skills ? formData.skills.split(',').map((s) => s.trim()) : [],
      eligibility: {
        minCgpa: Number(formData.eligibility.minCgpa) || 0,
        departments: formData.eligibility.departments
          ? formData.eligibility.departments.split(',').map((d) => d.trim())
          : ['All'],
      },
    };

    try {
      if (editingJob) {
        const res = await api.put(`/jobs/${editingJob._id}`, payload);
        if (res.data.success) {
          toast.success('Job drive updated successfully');
        }
      } else {
        const res = await api.post('/jobs', payload);
        if (res.data.success) {
          toast.success('New job drive posted successfully');
        }
      }
      setIsModalOpen(false);
      fetchJobs();
    } catch (error) {
      const msg = error.response?.data?.message || 'Error saving job details';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (job) => {
    const newStatus = job.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    try {
      const res = await api.put(`/jobs/${job._id}`, { status: newStatus });
      if (res.data.success) {
        toast.success(`Job marked as ${newStatus}`);
        fetchJobs();
      }
    } catch (error) {
      toast.error('Failed to change status');
    }
  };

  const handleDelete = async () => {
    if (!deletingJob) return;
    try {
      const res = await api.delete(`/jobs/${deletingJob._id}`);
      if (res.data.success) {
        toast.success('Job posting deleted');
        setDeletingJob(null);
        fetchJobs();
      }
    } catch (error) {
      toast.error('Failed to delete job');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />

      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Manage Job Openings
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Create, edit, close, or remove campus recruitment opportunities
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors flex items-center self-start"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Post New Job
          </button>
        </div>

        {/* Search Bar */}
        <div className="mb-6 max-w-md">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search job title, company, or skills..."
          />
        </div>

        {/* Jobs Table */}
        {loading ? (
          <LoadingSpinner text="Loading job listings..." />
        ) : jobs.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No job listings found"
            description="Create your first placement job drive to accept student applications."
            actionLabel="Post New Job"
            onAction={handleOpenAddModal}
          />
        ) : (
          <div>
            <JobTable
              jobs={jobs}
              onEdit={handleOpenEditModal}
              onDelete={(job) => setDeletingJob(job)}
              onToggleStatus={handleToggleStatus}
            />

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

      {/* Add / Edit Job Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingJob ? 'Edit Job Opening' : 'Post New Job Opening'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Job Title *
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Software Engineer"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                placeholder="Acme Corp"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Location *
              </label>
              <input
                type="text"
                required
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="San Francisco, CA / Remote"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Employment Type
              </label>
              <select
                value={formData.employmentType}
                onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Full-time">Full-time</option>
                <option value="Internship">Internship</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Package (CTC) *
              </label>
              <input
                type="text"
                required
                value={formData.salary}
                onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                placeholder="$120,000 / year"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Min CGPA Requirement
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={formData.eligibility.minCgpa}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    eligibility: { ...formData.eligibility, minCgpa: e.target.value },
                  })
                }
                placeholder="7.0"
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Application Deadline *
              </label>
              <input
                type="date"
                required
                value={formData.deadline}
                onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Eligible Departments (Comma separated, or "All")
            </label>
            <input
              type="text"
              value={formData.eligibility.departments}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  eligibility: { ...formData.eligibility, departments: e.target.value },
                })
              }
              placeholder="Computer Science, Information Technology, Data Science"
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Required Skills (Comma separated)
            </label>
            <input
              type="text"
              value={formData.skills}
              onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
              placeholder="React, Node.js, Python, System Design"
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Job Description *
            </label>
            <textarea
              required
              rows={4}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe roles, responsibilities, interview stages, and expectations..."
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting ? 'Saving...' : editingJob ? 'Save Changes' : 'Create Job Opening'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingJob}
        onClose={() => setDeletingJob(null)}
        title="Confirm Delete Job Posting"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Are you sure you want to delete the job posting for{' '}
            <strong className="text-slate-900">{deletingJob?.title}</strong> at{' '}
            <strong className="text-slate-900">{deletingJob?.company}</strong>?
          </p>
          <p className="text-xs text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-200">
            This action cannot be undone and will delete all associated student application records.
          </p>

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={() => setDeletingJob(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm"
            >
              Delete Job
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ManageJobs;
