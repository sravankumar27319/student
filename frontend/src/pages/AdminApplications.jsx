import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import ApplicationTable from '../components/ApplicationTable';
import SearchBar from '../components/SearchBar';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { FileCheck2, Filter, Send, History } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminApplications = () => {
  const [applications, setApplications] = useState([]);
  const [jobsList, setJobsList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1, limit: 15 });

  // Update Status Modal
  const [updatingApp, setUpdatingApp] = useState(null);
  const [newStatus, setNewStatus] = useState('Shortlisted');
  const [remarks, setRemarks] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Timeline View Modal
  const [selectedTimelineApp, setSelectedTimelineApp] = useState(null);

  useEffect(() => {
    fetchJobsList();
  }, []);

  useEffect(() => {
    fetchApplications();
  }, [search, selectedJobId, statusFilter, page]);

  const fetchJobsList = async () => {
    try {
      const res = await api.get('/jobs?limit=100');
      if (res.data.success) {
        setJobsList(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching jobs list for filter:', err);
    }
  };

  const fetchApplications = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page,
        limit: 15,
      });

      if (search) params.append('search', search);
      if (selectedJobId) params.append('jobId', selectedJobId);
      if (statusFilter) params.append('status', statusFilter);

      const res = await api.get(`/applications?${params.toString()}`);
      if (res.data.success) {
        setApplications(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
      toast.error('Failed to load applications');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenStatusModal = (app) => {
    setUpdatingApp(app);
    setNewStatus(app.status || 'Under Review');
    setRemarks('');
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    if (!updatingApp) return;

    try {
      setSubmittingStatus(true);
      const res = await api.put(`/applications/${updatingApp._id}/status`, {
        status: newStatus,
        remarks,
      });

      if (res.data.success) {
        toast.success(`Application updated to ${newStatus}. Student notified via email.`);
        setUpdatingApp(null);
        fetchApplications();
      }
    } catch (error) {
      const msg = error.response?.data?.message || 'Error updating status';
      toast.error(msg);
    } finally {
      setSubmittingStatus(false);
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
              Review Candidate Applications
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Screen candidate resumes, update application workflows, and trigger automated notification emails
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <SearchBar
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Search candidate name, email, roll no..."
              />
            </div>

            <div>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(e.target.value);
                  setPage(1);
                }}
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
              >
                <option value="">All Job Postings</option>
                {jobsList.map((job) => (
                  <option key={job._id} value={job._id}>
                    {job.company} - {job.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
              >
                <option value="">All Workflow Statuses</option>
                <option value="Applied">Applied</option>
                <option value="Under Review">Under Review</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Interview">Interview</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>
          </div>
        </div>

        {/* Applications List */}
        {loading ? (
          <LoadingSpinner text="Fetching applicant records..." />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title="No applications found"
            description="No applications match the selected job drive or status filter."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearch('');
              setSelectedJobId('');
              setStatusFilter('');
            }}
          />
        ) : (
          <div>
            <ApplicationTable
              applications={applications}
              isAdmin={true}
              onStatusUpdate={handleOpenStatusModal}
              onViewTimeline={(app) => setSelectedTimelineApp(app)}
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

      {/* Update Status Modal */}
      <Modal
        isOpen={!!updatingApp}
        onClose={() => setUpdatingApp(null)}
        title="Update Candidate Application Status"
      >
        {updatingApp && (
          <form onSubmit={handleSaveStatus} className="space-y-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
              <p>
                <strong>Candidate:</strong> {updatingApp.studentId?.name} (
                {updatingApp.studentId?.rollNumber} • {updatingApp.studentId?.department})
              </p>
              <p>
                <strong>Job:</strong> {updatingApp.jobId?.title} at {updatingApp.jobId?.company}
              </p>
              <p>
                <strong>Current Status:</strong> <StatusBadge status={updatingApp.status} />
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                New Workflow Status *
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800"
              >
                <option value="Applied">Applied</option>
                <option value="Under Review">Under Review</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Interview">Interview</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Remarks / Evaluation Feedback (Sent via Email)
              </label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Cleared technical round 1. Interview scheduled for Tuesday at 11 AM via Google Meet."
                className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <p className="text-[11px] text-indigo-700 bg-indigo-50 p-2.5 rounded-lg border border-indigo-100 flex items-center">
              <Send className="w-3.5 h-3.5 mr-1.5 flex-shrink-0" />
              Saving will automatically trigger an email update to {updatingApp.studentId?.email}.
            </p>

            <div className="flex justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setUpdatingApp(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingStatus}
                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50"
              >
                {submittingStatus ? 'Updating...' : 'Update & Notify'}
              </button>
            </div>
          </form>
        )}
      </Modal>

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

export default AdminApplications;
