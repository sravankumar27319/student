import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import {
  Building,
  MapPin,
  DollarSign,
  Calendar,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';

const JobDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [submittingApply, setSubmittingApply] = useState(false);

  useEffect(() => {
    fetchJobDetails();
  }, [id]);

  const fetchJobDetails = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/jobs/${id}`);
      if (res.data.success) {
        setJob(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching job:', err);
      toast.error('Could not load job details');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!user?.resume?.filename) {
      toast.error('Please upload your resume in your profile before applying!');
      navigate('/profile');
      return;
    }

    try {
      setSubmittingApply(true);
      const res = await api.post('/applications', { jobId: job._id });
      if (res.data.success) {
        toast.success(`Application submitted for ${job.title}!`);
        setShowApplyModal(false);
        fetchJobDetails();
      }
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to submit application';
      toast.error(msg);
    } finally {
      setSubmittingApply(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-16">
          <LoadingSpinner text="Loading role details..." />
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 py-16 text-center">
          <h2 className="text-xl font-bold text-slate-800">Job Posting Not Found</h2>
          <Link
            to="/jobs"
            className="mt-4 inline-flex items-center text-sm font-bold text-indigo-600 hover:underline"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Job List
          </Link>
        </div>
      </div>
    );
  }

  const deadlineDate = new Date(job.deadline);
  const isExpired = deadlineDate < new Date();
  const isEligible = job.isEligible !== false;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Job Description & Skills */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-100">
                <div>
                  <span className="text-xs font-extrabold text-indigo-600 uppercase tracking-wider">
                    {job.company}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                    {job.title}
                  </h1>
                  <p className="text-xs text-slate-500 mt-1 flex items-center">
                    <MapPin className="w-3.5 h-3.5 mr-1" />
                    {job.location} • {job.employmentType}
                  </p>
                </div>

                <div className="flex-shrink-0">
                  {job.applied ? (
                    <div className="flex flex-col items-end">
                      <span className="text-[11px] text-slate-400 font-bold uppercase mb-1">
                        Application Status
                      </span>
                      <StatusBadge status={job.applicationStatus || 'Applied'} />
                    </div>
                  ) : job.status === 'OPEN' && !isExpired ? (
                    <button
                      type="button"
                      disabled={!isEligible}
                      onClick={() => setShowApplyModal(true)}
                      className="inline-flex items-center px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl shadow-md shadow-indigo-100 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Apply Now <ArrowRight className="w-4 h-4 ml-1.5" />
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold">
                      Applications Closed
                    </span>
                  )}
                </div>
              </div>

              {/* Description Section */}
              <div className="py-6 border-b border-slate-100">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-3">
                  About the Opportunity & Job Description
                </h3>
                <div className="text-slate-700 text-sm leading-relaxed whitespace-pre-line">
                  {job.description}
                </div>
              </div>

              {/* Skills Required */}
              <div className="pt-6">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-3">
                  Required Competencies & Skills
                </h3>
                <div className="flex flex-wrap gap-2">
                  {job.skills?.map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 bg-slate-100 text-slate-700 font-medium text-xs rounded-lg border border-slate-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Key Criteria & Eligibility Check */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4 pb-2 border-b border-slate-100">
                Drive Overview
              </h3>

              <div className="space-y-4 text-xs">
                <div className="flex items-start justify-between">
                  <span className="text-slate-500 font-medium flex items-center">
                    <DollarSign className="w-4 h-4 text-slate-400 mr-1.5" /> Package (CTC)
                  </span>
                  <span className="font-extrabold text-slate-900 text-sm">{job.salary}</span>
                </div>

                <div className="flex items-start justify-between">
                  <span className="text-slate-500 font-medium flex items-center">
                    <Clock className="w-4 h-4 text-slate-400 mr-1.5" /> Deadline
                  </span>
                  <span
                    className={`font-semibold ${
                      isExpired ? 'text-rose-600 font-bold' : 'text-slate-800'
                    }`}
                  >
                    {deadlineDate.toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-start justify-between">
                  <span className="text-slate-500 font-medium flex items-center">
                    <Briefcase className="w-4 h-4 text-slate-400 mr-1.5" /> Type
                  </span>
                  <span className="font-semibold text-slate-800">{job.employmentType}</span>
                </div>
              </div>

              {/* Eligibility Box */}
              <div className="mt-6 pt-6 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">
                  Eligibility Criteria
                </h4>

                <div
                  className={`p-4 rounded-xl border ${
                    isEligible
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-amber-50/60 border-amber-200'
                  }`}
                >
                  <div className="flex items-center space-x-2 mb-2">
                    {isEligible ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    )}
                    <span
                      className={`text-xs font-bold ${
                        isEligible ? 'text-emerald-900' : 'text-amber-900'
                      }`}
                    >
                      {isEligible ? 'You Meet The Eligibility Criteria' : 'Eligibility Notice'}
                    </span>
                  </div>

                  <ul className="text-[11px] text-slate-600 space-y-1.5 ml-6 list-disc">
                    <li>
                      Minimum CGPA required: <strong>{job.eligibility?.minCgpa || '0.0'}</strong> (Your
                      CGPA: {user?.cgpa || 0})
                    </li>
                    <li>
                      Eligible Departments:{' '}
                      <strong>
                        {job.eligibility?.departments?.length
                          ? job.eligibility.departments.join(', ')
                          : 'All Branches'}
                      </strong>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Confirmation Modal */}
      <Modal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        title="Submit Job Application"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            You are about to apply for <strong className="text-slate-900">{job.title}</strong> at{' '}
            <strong className="text-slate-900">{job.company}</strong>.
          </p>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1 text-slate-600">
            <p>
              Candidate: <strong>{user?.name}</strong> ({user?.department})
            </p>
            <p>
              Resume:{' '}
              <strong className="text-indigo-600">
                {user?.resume?.originalName || 'Active Resume'}
              </strong>
            </p>
          </div>

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={() => setShowApplyModal(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={submittingApply}
              className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50"
            >
              {submittingApply ? 'Submitting...' : 'Confirm Application'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default JobDetails;
