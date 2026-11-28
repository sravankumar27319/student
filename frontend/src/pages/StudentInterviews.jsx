import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import Navbar from '../components/Navbar';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import {
  CalendarClock,
  Clock,
  CheckCircle2,
  Award,
  MapPin,
  ArrowRight,
  ListChecks,
} from 'lucide-react';
import toast from 'react-hot-toast';

function formatCountdown(targetDate) {
  const diff = new Date(targetDate) - new Date();
  if (diff <= 0) return 'Starting / Past';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

const StudentInterviews = () => {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming'); // upcoming | completed | all

  useEffect(() => {
    const fetchMyInterviews = async () => {
      try {
        setLoading(true);
        const res = await api.get('/interviews/my');
        if (res.data.success) setInterviews(res.data.data);
      } catch (err) {
        toast.error('Failed to load your interview schedule');
      } finally {
        setLoading(false);
      }
    };
    fetchMyInterviews();
  }, []);

  const now = new Date();
  const upcoming = interviews.filter(
    (i) => i.scheduleStatus !== 'Cancelled' && i.scheduleStatus !== 'Completed' && new Date(i.scheduledAt) >= now
  );
  const completed = interviews.filter(
    (i) => i.scheduleStatus === 'Completed' || (i.scheduleStatus !== 'Cancelled' && new Date(i.scheduledAt) < now)
  );
  const cancelled = interviews.filter((i) => i.scheduleStatus === 'Cancelled');
  const nextInterview = upcoming[0] || null;
  const publishedResultsCount = interviews.filter((i) => i.resultsPublished).length;

  const displayed =
    tab === 'upcoming'
      ? upcoming
      : tab === 'completed'
      ? completed
      : tab === 'cancelled'
      ? cancelled
      : interviews;

  const scheduleBadge = (status) => {
    const map = {
      Scheduled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
      Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
      Completed: 'bg-violet-50 text-violet-700 border-violet-200',
    };
    return (
      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${map[status] || 'bg-slate-100 text-slate-700'}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Interview Preparation Center
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Your upcoming interview rounds, countdowns, preparation checklists, and published results
          </p>
        </div>

        {/* Next Interview Highlight Card */}
        {nextInterview && (
          <div className="mb-8 bg-white border border-indigo-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                <Clock className="w-3 h-3 mr-1" /> Next Interview • {formatCountdown(nextInterview.scheduledAt)}
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">
                {nextInterview.company} — {nextInterview.jobTitle}
              </h2>
              <p className="text-xs text-slate-600">
                <strong>{nextInterview.roundName}</strong> ({nextInterview.roundType}) •{' '}
                {new Date(nextInterview.scheduledAt).toLocaleString()} • {nextInterview.venue || 'Campus Venue'}
              </p>
            </div>
            <Link
              to={`/interviews/${nextInterview.roundId}`}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm inline-flex items-center whitespace-nowrap"
            >
              Open Prep Checklist <ArrowRight className="w-4 h-4 ml-1.5" />
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <StatCard title="Upcoming" value={upcoming.length} icon={Clock} color="indigo" />
          <StatCard title="Total Assigned" value={interviews.length} icon={CalendarClock} color="cyan" />
          <StatCard title="Completed / Past" value={completed.length} icon={CheckCircle2} color="violet" />
          <StatCard title="Results Published" value={publishedResultsCount} icon={Award} color="green" />
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { key: 'upcoming', label: `Upcoming (${upcoming.length})` },
            { key: 'completed', label: `Completed (${completed.length})` },
            { key: 'cancelled', label: `Cancelled (${cancelled.length})` },
            { key: 'all', label: `All (${interviews.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === t.key
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner text="Loading your interview preparation center..." />
        ) : displayed.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No Interviews Scheduled Yet"
            description="Once you are shortlisted and assigned to an interview round, it will appear here with preparation checklists and details."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {displayed.map((item) => {
              const prog = item.checklistProgress || { completed: 0, total: 0, percentage: 0 };
              return (
                <div
                  key={item.roundId}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
                          Round {item.roundNumber} • {item.roundType}
                        </span>
                        <h3 className="text-base font-bold text-slate-900 mt-0.5">{item.roundName}</h3>
                        <p className="text-xs font-semibold text-slate-600">
                          {item.company} — {item.jobTitle}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {scheduleBadge(item.scheduleStatus)}
                        {item.scheduleStatus !== 'Cancelled' && new Date(item.scheduledAt) > now && (
                          <span className="text-[10px] font-bold text-indigo-600">
                            {formatCountdown(item.scheduledAt)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-100 mb-4">
                      <p><strong>Date & Time:</strong> {new Date(item.scheduledAt).toLocaleString()}</p>
                      <p className="flex items-center">
                        <strong className="mr-1.5">Venue:</strong>
                        <span className="inline-flex items-center text-amber-700 font-semibold">
                          <MapPin className="w-3.5 h-3.5 mr-1" /> {item.venue || 'Campus Venue'}
                        </span>
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span><strong>Stage:</strong></span>
                        <StatusBadge status={item.applicationStatus} />
                      </div>
                    </div>

                    {prog.total > 0 && (
                      <div className="mb-4">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
                          <span className="flex items-center">
                            <ListChecks className="w-3.5 h-3.5 mr-1 text-indigo-600" /> Prep Checklist
                          </span>
                          <span>{prog.completed}/{prog.total} ({prog.percentage}%)</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div className="bg-indigo-600 h-full rounded-full transition-all" style={{ width: `${prog.percentage}%` }} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    {item.resultsPublished ? (
                      <span className="text-xs font-bold text-emerald-700">Outcome: {item.resultStatus}</span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Result not published yet</span>
                    )}
                    <Link
                      to={`/interviews/${item.roundId}`}
                      className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl inline-flex items-center"
                    >
                      Details & Prep <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default StudentInterviews;
