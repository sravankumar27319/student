import React from 'react';

const StatCard = ({ title, value, color = 'indigo', subtitle }) => {
  const accentMap = {
    indigo: 'border-t-indigo-600',
    amber: 'border-t-amber-500',
    violet: 'border-t-violet-600',
    cyan: 'border-t-cyan-600',
    green: 'border-t-emerald-600',
    red: 'border-t-rose-600',
    slate: 'border-t-slate-500',
  };

  const accentBorder = accentMap[color] || accentMap.indigo;

  return (
    <div className={`bg-white border border-slate-200 border-t-2 ${accentBorder} rounded-xl p-5 sm:p-6 shadow-sm`}>
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{title}</p>
      <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">{value}</h3>
      {subtitle && <p className="text-xs text-slate-500 mt-1.5">{subtitle}</p>}
    </div>
  );
};

export default StatCard;
