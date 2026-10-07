import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Navbar from '../components/Navbar';
import ApplicationTable from '../components/ApplicationTable';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import { FileCheck, Search, Filter, History, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

const Applications = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedTimelineApp, setSelectedTimelineApp] = useState(null);

  useEffect(() => {
    fetchMyApplications();
  }, []);

  const fetchMyApplications = async () => {
    try {
      setLoading(true);
      const res = await api.get('/applications/my');
      if (res.data.success) {
        setApplications(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
      toast.error('Failed to load your applications');
    } finally {
      setLoading(false);
    }
  };

  const filteredApplications = applications.filter((app) => {
    if (statusFilter && app.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              My Job Applications
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Track the progress, evaluation status, and interview rounds for your applications
            </p>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="py-2 px-3.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
            >
              <option value="">All Application Statuses</option>
              <option value="Applied">Applied</option>
              <option value="Under Review">Under Review</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Interview">Interview</option>
              <option value="Selected">Selected</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Fetching your application submissions..." />
        ) : filteredApplications.length === 0 ? (
          <EmptyState
            icon={FileCheck}
            title={statusFilter ? `No applications with status "${statusFilter}"` : 'No applications found'}
            description="You have not submitted any applications for open drives yet."
            actionLabel="Browse Available Jobs"
            onAction={() => (window.location.href = '/jobs')}
          />
        ) : (
          <ApplicationTable
            applications={filteredApplications}
            isAdmin={false}
            onViewTimeline={(app) => setSelectedTimelineApp(app)}
          />
        )}
      </main>

      {/* Timeline Modal */}
      <Modal
        isOpen={!!selectedTimelineApp}
        onClose={() => setSelectedTimelineApp(null)}
        title="Application Status Timeline"
      >
        {selectedTimelineApp && (
          <div>
            <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <h4 className="text-base font-bold text-slate-900">
                {selectedTimelineApp.jobId?.title}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedTimelineApp.jobId?.company} • Applied on{' '}
                {new Date(selectedTimelineApp.appliedAt).toLocaleDateString()}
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

export default Applications;
