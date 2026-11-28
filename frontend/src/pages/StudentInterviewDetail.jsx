import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import {
  ArrowLeft,
  CalendarClock,
  MapPin,
  BookOpen,
  FileText,
  CheckSquare,
  Square,
  Award,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

const StudentInterviewDetail = () => {
  const { roundId } = useParams();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingChecklist, setSavingChecklist] = useState(false);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await api.get(`/interviews/my/${roundId}`);
        if (res.data.success) setDetail(res.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load interview details');
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [roundId]);

  const handleToggleItem = async (itemId) => {
    if (!detail || savingChecklist) return;
    const current = detail.completedChecklistItems || [];
    const next = current.includes(itemId)
      ? current.filter((id) => id !== itemId)
      : [...current, itemId];

    // Optimistic update
    const total = detail.prepChecklist?.length || 0;
    const percentage = total > 0 ? Math.round((next.length / total) * 100) : 0;
    setDetail((prev) => ({
      ...prev,
      completedChecklistItems: next,
      checklistProgress: { completed: next.length, total, percentage },
    }));

    try {
      setSavingChecklist(true);
      const res = await api.put(`/interviews/my/${roundId}/checklist`, {
        completedItems: next,
      });
      if (res.data.success) {
        setDetail((prev) => ({
          ...prev,
          completedChecklistItems: res.data.data.completedChecklistItems,
          checklistProgress: res.data.data.checklistProgress,
        }));
      }
    } catch (err) {
      toast.error('Failed to save checklist progress');
    } finally {
      setSavingChecklist(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-12">
          <LoadingSpinner text="Loading interview preparation details..." />
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
          <Link to="/interviews" className="inline-flex items-center text-xs font-bold text-indigo-600">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Interviews
          </Link>
          <ErrorMessage message={error || 'Interview round not found'} />
        </div>
      </div>
    );
  }

  const prog = detail.checklistProgress || { completed: 0, total: 0, percentage: 0 };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Link to="/interviews" className="inline-flex items-center text-xs font-bold text-indigo-600 hover:text-indigo-800">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to Interview Preparation Center
        </Link>

        {/* Header Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
                {detail.driveTitle || `${detail.company} Drive`} • Round {detail.roundNumber} ({detail.roundType})
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{detail.roundName}</h1>
              <p className="text-sm font-semibold text-slate-600">
                {detail.company} — {detail.jobTitle} ({detail.location} • {detail.salary})
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {detail.scheduleStatus}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <p className="text-slate-500 font-bold uppercase text-[10px]">Date & Time</p>
              <p className="font-bold text-slate-900 mt-1 flex items-center">
                <CalendarClock className="w-4 h-4 mr-1.5 text-indigo-600" />
                {new Date(detail.scheduledAt).toLocaleString()}
              </p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <p className="text-slate-500 font-bold uppercase text-[10px]">Duration</p>
              <p className="font-bold text-slate-900 mt-1">{detail.durationMinutes} minutes</p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <p className="text-slate-500 font-bold uppercase text-[10px]">Physical Venue</p>
              <p className="font-bold text-slate-900 mt-1 flex items-center">
                <MapPin className="w-4 h-4 mr-1.5 text-amber-600" /> {detail.venue || 'Campus Placement Cell'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Checklist + Topics + Instructions */}
          <div className="lg:col-span-2 space-y-6">
            {/* Preparation Checklist */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Preparation Checklist
                </h2>
                <span className="text-xs font-extrabold text-indigo-600">
                  {prog.completed}/{prog.total} Completed ({prog.percentage}%)
                </span>
              </div>

              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mb-4">
                <div
                  className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${prog.percentage}%` }}
                />
              </div>

              {detail.prepChecklist?.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No custom checklist items configured for this round.
                </p>
              ) : (
                <div className="space-y-2">
                  {detail.prepChecklist.map((item) => {
                    const checked = (detail.completedChecklistItems || []).includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleToggleItem(item.id)}
                        className={`w-full text-left p-3 rounded-xl border flex items-center space-x-3 transition-colors text-xs ${
                          checked
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            : 'bg-slate-50/60 border-slate-200 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        )}
                        <span className={`font-semibold ${checked ? 'line-through opacity-80' : ''}`}>
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Instructions & Topics */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 text-xs">
              {detail.prepTopics?.length > 0 && (
                <div>
                  <h3 className="font-bold uppercase tracking-wider text-slate-900 mb-2 flex items-center">
                    <BookOpen className="w-4 h-4 mr-1.5 text-indigo-600" /> Preparation Topics
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {detail.prepTopics.map((t, idx) => (
                      <span key={idx} className="px-3 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {detail.requiredDocuments?.length > 0 && (
                <div>
                  <h3 className="font-bold uppercase tracking-wider text-slate-900 mb-2 flex items-center">
                    <FileText className="w-4 h-4 mr-1.5 text-indigo-600" /> Required Documents
                  </h3>
                  <ul className="list-disc list-inside text-slate-600 space-y-1">
                    {detail.requiredDocuments.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {detail.instructions && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <h3 className="font-bold text-amber-900 mb-1 flex items-center">
                    <AlertCircle className="w-4 h-4 mr-1.5" /> Admin Instructions
                  </h3>
                  <p className="text-amber-800 leading-relaxed">{detail.instructions}</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Col: Outcome & Drive Timeline */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm text-xs">
              <h3 className="font-bold uppercase tracking-wider text-slate-900 mb-3 flex items-center">
                <Award className="w-4 h-4 mr-1.5 text-indigo-600" /> Attendance & Outcome
              </h3>
              <p className="text-xs text-slate-600 mb-1">
                Attendance: <strong className="text-slate-900">{detail.attendanceStatus || 'Pending'}</strong>
              </p>
              <p className="text-sm font-extrabold text-indigo-700">{detail.resultStatus}</p>
              {detail.resultsPublished && detail.remarks && (
                <p className="mt-2 text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100 italic">
                  "{detail.remarks}"
                </p>
              )}
              {!detail.resultsPublished && (
                <p className="text-slate-500 mt-1">
                  Results will appear here once published by the placement team.
                </p>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm text-xs">
              <h3 className="font-bold uppercase tracking-wider text-slate-900 mb-4">
                Drive Round Timeline
              </h3>
              <div className="space-y-3 border-l-2 border-indigo-200 pl-4">
                {(detail.driveTimeline || []).map((r) => (
                  <Link
                    key={r.roundId}
                    to={`/interviews/${r.roundId}`}
                    className={`block p-3 rounded-xl border transition-colors ${
                      r.roundId === detail.roundId
                        ? 'bg-indigo-50 border-indigo-300'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <p className="font-bold text-slate-900">
                      R{r.roundNumber}: {r.roundName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(r.scheduledAt).toLocaleDateString()} • {r.scheduleStatus}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default StudentInterviewDetail;
