import React from 'react';

const StatusBadge = ({ status }) => {
  // Styles strictly conforming to Section 6 of the implementation plan
  const badgeConfig = {
    'Applied': 'bg-blue-100 text-blue-700 border-blue-200',
    'Under Review': 'bg-amber-100 text-amber-800 border-amber-200',
    'Shortlisted': 'bg-violet-100 text-violet-700 border-violet-200',
    'Interview': 'bg-cyan-100 text-cyan-700 border-cyan-200',
    'Selected': 'bg-green-100 text-green-700 border-green-200',
    'Rejected': 'bg-red-100 text-red-700 border-red-200',
    'Withdrawn': 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const style = badgeConfig[status] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide border ${style}`}
    >
      <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-current opacity-70"></span>
      {status || 'Unknown'}
    </span>
  );
};

export default StatusBadge;
