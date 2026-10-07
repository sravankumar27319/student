import React from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  MapPin,
  DollarSign,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
} from 'lucide-react';
import StatusBadge from './StatusBadge';

const JobCard = ({ job, onQuickApply }) => {
  const deadlineDate = new Date(job.deadline);
  const formattedDeadline = deadlineDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const isExpired = job.isExpired || deadlineDate < new Date();
  const isEligible = job.isEligible !== false;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between h-full">
      <div>
        {/* Top Header: Company + Status */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <span className="text-xs font-bold text-indigo-600 tracking-wide uppercase">
              {job.company}
            </span>
            <h3 className="text-lg font-bold text-slate-900 mt-0.5 leading-snug">
              {job.title}
            </h3>
          </div>

          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
            {job.applied ? (
              <StatusBadge status={job.applicationStatus || 'Applied'} />
            ) : job.status === 'CLOSED' || isExpired ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                Closed
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Open
              </span>
            )}
          </div>
        </div>

        {/* Key Info Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100">
          <div className="flex items-center">
            <DollarSign className="w-3.5 h-3.5 text-slate-400 mr-1.5 flex-shrink-0" />
            <span className="font-semibold text-slate-800 truncate">{job.salary}</span>
          </div>

          <div className="flex items-center">
            <MapPin className="w-3.5 h-3.5 text-slate-400 mr-1.5 flex-shrink-0" />
            <span className="truncate">{job.location}</span>
          </div>

          <div className="flex items-center">
            <Briefcase className="w-3.5 h-3.5 text-slate-400 mr-1.5 flex-shrink-0" />
            <span>{job.employmentType}</span>
          </div>

          <div className="flex items-center">
            <Clock className="w-3.5 h-3.5 text-slate-400 mr-1.5 flex-shrink-0" />
            <span className={isExpired ? 'text-rose-600 font-semibold' : ''}>
              {isExpired ? 'Expired' : formattedDeadline}
            </span>
          </div>
        </div>

        {/* Short Description */}
        <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
          {job.description}
        </p>

        {/* Skills */}
        {job.skills && job.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {job.skills.slice(0, 4).map((skill, index) => (
              <span
                key={index}
                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium"
              >
                {skill}
              </span>
            ))}
            {job.skills.length > 4 && (
              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-400 text-[11px]">
                +{job.skills.length - 4}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer & Actions */}
      <div className="pt-4 border-t border-slate-100 mt-auto">
        <div className="flex items-center justify-between mb-3 text-[11px]">
          <span className="text-slate-500">
            Eligibility: Min CGPA{' '}
            <strong className="text-slate-700">
              {job.eligibility?.minCgpa || '0.0'}+
            </strong>
          </span>

          {!job.applied && !isExpired && job.status === 'OPEN' && (
            <span
              className={`inline-flex items-center font-medium ${
                isEligible ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {isEligible ? (
                <>
                  <CheckCircle2 className="w-3 h-3 mr-1" /> Eligible
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3 h-3 mr-1" /> Ineligible
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/jobs/${job._id}`}
            className="flex-1 inline-flex items-center justify-center px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 hover:text-indigo-600 transition-colors shadow-sm"
          >
            View Details
          </Link>

          {!job.applied && !isExpired && job.status === 'OPEN' && onQuickApply && (
            <button
              type="button"
              onClick={() => onQuickApply(job)}
              disabled={!isEligible}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              Apply
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </button>
          )}

          {job.applied && (
            <Link
              to="/applications"
              className="inline-flex items-center justify-center px-3 py-2 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors"
            >
              Track Application
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default JobCard;
