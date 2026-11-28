import React from 'react';
import StatusBadge from './StatusBadge';
import { resolveApiUrl } from '../services/api';
import { FileText, ExternalLink, MoreVertical, History, User } from 'lucide-react';

const ApplicationTable = ({
  applications,
  isAdmin = false,
  onStatusUpdate,
  onViewTimeline,
  onViewStudentProfile,
}) => {
  if (!applications || applications.length === 0) {
    return null;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase tracking-wider font-bold">
            {isAdmin && <th className="py-3.5 px-4">Student</th>}
            <th className="py-3.5 px-4">Job & Company</th>
            {isAdmin && <th className="py-3.5 px-4">Dept / CGPA</th>}
            <th className="py-3.5 px-4">Applied Date</th>
            <th className="py-3.5 px-4">Resume</th>
            <th className="py-3.5 px-4 text-center">Status</th>
            <th className="py-3.5 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {applications.map((app) => {
            const student = app.studentId || {};
            const job = app.jobId || {};
            const appliedDate = new Date(app.appliedAt || app.createdAt).toLocaleDateString(
              'en-US',
              {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }
            );

            return (
              <tr key={app._id} className="hover:bg-slate-50/70 transition-colors">
                {/* Admin-only: Student Info */}
                {isAdmin && (
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => onViewStudentProfile && onViewStudentProfile(student)}
                      className="text-left group"
                    >
                      <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors flex items-center">
                        {student.name || 'Unnamed Student'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {student.rollNumber || student.email}
                      </p>
                    </button>
                  </td>
                )}

                {/* Job & Company */}
                <td className="py-3.5 px-4">
                  <p className="font-bold text-slate-900">{job.title || 'Untitled Job'}</p>
                  <p className="text-slate-500 font-medium">{job.company || 'Unknown Company'}</p>
                </td>

                {/* Admin-only: Dept & CGPA */}
                {isAdmin && (
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-800">
                      {student.department || 'General'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      CGPA: <strong className="text-slate-700">{student.cgpa || 'N/A'}</strong>
                    </p>
                  </td>
                )}

                {/* Applied Date */}
                <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                  {appliedDate}
                </td>

                {/* Resume Link */}
                <td className="py-3.5 px-4 whitespace-nowrap">
                  {app.resume && app.resume.url ? (
                    <a
                      href={resolveApiUrl(app.resume.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-md transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5 mr-1" />
                      Resume
                    </a>
                  ) : (
                    <span className="text-slate-400 italic text-[11px]">No file</span>
                  )}
                </td>

                {/* Status Badge */}
                <td className="py-3.5 px-4 text-center whitespace-nowrap">
                  <StatusBadge status={app.status} />
                </td>

                {/* Actions */}
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center space-x-1.5">
                    {/* View Timeline Button */}
                    <button
                      type="button"
                      onClick={() => onViewTimeline(app)}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors inline-flex items-center text-xs font-medium"
                      title="View Status Timeline"
                    >
                      <History className="w-4 h-4 mr-1" />
                      Timeline
                    </button>

                    {/* Admin Status Update Button */}
                    {isAdmin && onStatusUpdate && (
                      <button
                        type="button"
                        onClick={() => onStatusUpdate(app)}
                        className="px-2.5 py-1 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors"
                      >
                        Update
                      </button>
                    )}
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

export default ApplicationTable;
