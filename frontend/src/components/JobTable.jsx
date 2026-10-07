import React from 'react';
import { Edit2, Trash2, ToggleLeft, ToggleRight, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';

const JobTable = ({ jobs, onEdit, onDelete, onToggleStatus }) => {
  if (!jobs || jobs.length === 0) {
    return null;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase tracking-wider font-bold">
            <th className="py-3.5 px-4">Job Title & Company</th>
            <th className="py-3.5 px-4">Location / Type</th>
            <th className="py-3.5 px-4">Package (CTC)</th>
            <th className="py-3.5 px-4">Eligibility</th>
            <th className="py-3.5 px-4">Deadline</th>
            <th className="py-3.5 px-4 text-center">Status</th>
            <th className="py-3.5 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {jobs.map((job) => {
            const deadlineDate = new Date(job.deadline);
            const isExpired = deadlineDate < new Date();

            return (
              <tr key={job._id} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3.5 px-4">
                  <p className="font-bold text-slate-900 text-sm">{job.title}</p>
                  <p className="text-slate-500 font-medium">{job.company}</p>
                </td>

                <td className="py-3.5 px-4">
                  <p className="font-medium text-slate-800">{job.location}</p>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                    {job.employmentType}
                  </span>
                </td>

                <td className="py-3.5 px-4 font-semibold text-slate-900">
                  {job.salary}
                </td>

                <td className="py-3.5 px-4">
                  <span className="font-semibold text-slate-800">
                    Min CGPA: {job.eligibility?.minCgpa || 'None'}
                  </span>
                  <p className="text-[11px] text-slate-500 truncate max-w-[140px]">
                    {job.eligibility?.departments?.length
                      ? job.eligibility.departments.join(', ')
                      : 'All Departments'}
                  </p>
                </td>

                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className={isExpired ? 'text-rose-600 font-semibold' : 'text-slate-700'}>
                    {deadlineDate.toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                  {isExpired && (
                    <span className="block text-[10px] text-rose-500 font-bold uppercase">
                      Expired
                    </span>
                  )}
                </td>

                <td className="py-3.5 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => onToggleStatus(job)}
                    className="inline-flex items-center"
                    title={`Click to ${job.status === 'OPEN' ? 'Close' : 'Open'} job`}
                  >
                    {job.status === 'OPEN' ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors">
                        <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-emerald-500"></span>
                        OPEN
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 transition-colors">
                        <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-slate-400"></span>
                        CLOSED
                      </span>
                    )}
                  </button>
                </td>

                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={() => onEdit(job)}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                      title="Edit Job"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDelete(job)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Delete Job"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default JobTable;
