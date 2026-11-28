import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import DeptSidebar from '../components/DeptSidebar';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import SearchBar from '../components/SearchBar';
import {
  CalendarClock,
  Plus,
  Users,
  Send,
  Edit2,
  XCircle,
  CheckCircle2,
  Calendar,
  Award,
  Trash2,
  MapPin,
  ArrowUp,
  ArrowDown,
  Clock,
  Activity,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

const ROUND_TYPES = ['Coding', 'Aptitude', 'Technical', 'HR', 'Group Discussion', 'Managerial', 'Custom'];
const RESULT_OPTIONS = ['Pending', 'Invited', 'Scheduled', 'Passed', 'Failed', 'Shortlisted', 'Selected', 'Rejected'];
const ATTENDANCE_OPTIONS = ['Pending', 'Attended', 'Absent'];

const SUGGESTED_CHECKLISTS = {
  Coding: ['Arrays', 'Strings', 'Hashing', 'Two pointers', 'Sliding window', 'Binary search'],
  Technical: ['Resume', 'Projects', 'Java/OOP', 'DBMS/SQL', 'OS', 'Computer networks'],
  HR: ['Self-introduction', 'Strengths/weaknesses', 'Career goals', 'Company research', 'Behavioral questions'],
  Aptitude: ['Quantitative aptitude', 'Logical reasoning', 'Verbal ability', 'Time & work / Probability'],
};

const emptyRound = () => ({
  roundName: '',
  roundType: 'Technical',
  customRoundType: '',
  scheduledAt: '',
  durationMinutes: 60,
  venue: '',
  prepTopics: '',
  prepChecklist: '',
  instructions: '',
  requiredDocuments: '',
  reminderSettings: { remindOnPublish: true, remind24h: true, remind1h: false },
});

const AdminInterviews = () => {
  const { isMainAdmin } = useAuth();
  const ActiveSidebar = isMainAdmin ? Sidebar : DeptSidebar;

  const [stats, setStats] = useState(null);
  const [drives, setDrives] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('drives'); // drives | calendar | results

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [roundTypeFilter, setRoundTypeFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Create Drive Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [driveTitle, setDriveTitle] = useState('');
  const [driveDescription, setDriveDescription] = useState('');
  const [driveGradYear, setDriveGradYear] = useState('2027');
  const [newRounds, setNewRounds] = useState([emptyRound()]);
  const [submitting, setSubmitting] = useState(false);

  // Add / Edit Round Modal
  const [roundModal, setRoundModal] = useState(null);
  const [roundForm, setRoundForm] = useState(emptyRound());

  // Participants Modal
  const [partModalRound, setPartModalRound] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [candidatePool, setCandidatePool] = useState([]);
  const [poolMode, setPoolMode] = useState('applied');
  const [poolSearch, setPoolSearch] = useState('');
  const [selectedCandidateIds, setSelectedCandidateIds] = useState([]);
  const [loadingParts, setLoadingParts] = useState(false);

  // Publish Confirmation Modal
  const [publishConfirmRound, setPublishConfirmRound] = useState(null);
  const [publishPreviewCount, setPublishPreviewCount] = useState(0);

  // Results Management
  const [resultsRoundId, setResultsRoundId] = useState('');
  const [resultsParticipants, setResultsParticipants] = useState([]);
  const [selectedResultIds, setSelectedResultIds] = useState([]);

  useEffect(() => {
    fetchData();
  }, [search, statusFilter, roundTypeFilter, dateFrom, dateTo]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (statusFilter !== 'All') params.append('status', statusFilter);
      if (roundTypeFilter !== 'All') params.append('roundType', roundTypeFilter);
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);

      const [statsRes, drivesRes, jobsRes] = await Promise.all([
        api.get('/interviews/stats'),
        api.get(`/interviews/drives?${params.toString()}`),
        api.get('/jobs?limit=50'),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (drivesRes.data.success) {
        setDrives(drivesRes.data.data);
        const firstRound = drivesRes.data.data.flatMap((d) => d.rounds)[0];
        if (firstRound && !resultsRoundId) {
          setResultsRoundId(firstRound.id);
          fetchResultsParticipants(firstRound.id);
        }
      }
      if (jobsRes.data.success) {
        setJobs(jobsRes.data.data);
        if (jobsRes.data.data.length > 0 && !selectedJobId) {
          setSelectedJobId(jobsRes.data.data[0].id);
        }
      }
    } catch (err) {
      toast.error('Failed to load interview dashboard');
    } finally {
      setLoading(false);
    }
  };

  const fetchResultsParticipants = async (roundId) => {
    if (!roundId) return;
    try {
      const res = await api.get(`/interviews/rounds/${roundId}/participants`);
      if (res.data.success) {
        setResultsParticipants(res.data.data);
        setSelectedResultIds([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateDrive = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const formattedRounds = newRounds.map((r) => ({
        ...r,
        roundType: r.roundType === 'Custom' ? (r.customRoundType || 'Other') : r.roundType,
        scheduledAt: new Date(r.scheduledAt).toISOString(),
      }));
      const res = await api.post('/interviews/drives', {
        jobId: selectedJobId,
        title: driveTitle,
        description: driveDescription,
        graduationYear: driveGradYear ? Number(driveGradYear) : null,
        rounds: formattedRounds,
      });
      if (res.data.success) {
        toast.success(res.data.message);
        setCreateOpen(false);
        setDriveTitle('');
        setDriveDescription('');
        setNewRounds([emptyRound()]);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create interview drive');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDriveStatusChange = async (driveId, status) => {
    try {
      const res = await api.patch(`/interviews/drives/${driveId}/status`, { status });
      if (res.data.success) {
        toast.success(res.data.message);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update drive status');
    }
  };

  const openAddRound = (drive) => {
    setRoundModal({ mode: 'add', driveId: drive.id });
    setRoundForm(emptyRound());
  };

  const openEditRound = (round) => {
    const dt = new Date(round.scheduledAt);
    const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    const isStd = ROUND_TYPES.includes(round.roundType);
    setRoundModal({ mode: 'edit', roundId: round.id });
    setRoundForm({
      roundName: round.roundName,
      roundType: isStd ? round.roundType : 'Custom',
      customRoundType: isStd ? '' : round.roundType,
      scheduledAt: localIso,
      durationMinutes: round.durationMinutes,
      venue: round.venue || '',
      prepTopics: (round.prepTopics || []).join(', '),
      prepChecklist: (round.prepChecklist || []).map((c) => c.title).join('\n'),
      instructions: round.instructions || '',
      requiredDocuments: (round.requiredDocuments || []).join(', '),
      reminderSettings: round.reminderSettings || { remindOnPublish: true, remind24h: true, remind1h: false },
    });
  };

  const handleSaveRound = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload = {
        ...roundForm,
        roundType:
          roundForm.roundType === 'Custom'
            ? roundForm.customRoundType || 'Other'
            : roundForm.roundType,
        scheduledAt: new Date(roundForm.scheduledAt).toISOString(),
      };
      if (roundModal.mode === 'add') {
        const res = await api.post(`/interviews/drives/${roundModal.driveId}/rounds`, payload);
        if (res.data.success) toast.success('Round added as Draft');
      } else {
        const res = await api.put(`/interviews/rounds/${roundModal.roundId}`, payload);
        if (res.data.success) toast.success('Round schedule updated');
      }
      setRoundModal(null);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save round');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMoveRound = async (drive, index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= drive.rounds.length) return;
    const reordered = [...drive.rounds];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    try {
      const res = await api.put(`/interviews/drives/${drive.id}/rounds/reorder`, {
        orderedRoundIds: reordered.map((r) => r.id),
      });
      if (res.data.success) {
        toast.success('Round order updated');
        fetchData();
      }
    } catch (err) {
      toast.error('Failed to reorder rounds');
    }
  };

  const handleDeleteRound = async (round) => {
    if (!window.confirm(`Delete "${round.roundName}"? This cannot be undone.`)) return;
    try {
      const res = await api.delete(`/interviews/rounds/${round.id}`);
      if (res.data.success) {
        toast.success(res.data.message);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete round');
    }
  };

  const openParticipantsModal = async (round) => {
    setPartModalRound(round);
    setSelectedCandidateIds([]);
    setPoolMode('applied');
    setPoolSearch('');
    await Promise.all([
      loadRoundParticipants(round.id),
      loadCandidatePool(round.jobId, 'applied', ''),
    ]);
  };

  const loadRoundParticipants = async (roundId) => {
    try {
      setLoadingParts(true);
      const res = await api.get(`/interviews/rounds/${roundId}/participants`);
      if (res.data.success) setParticipants(res.data.data);
    } finally {
      setLoadingParts(false);
    }
  };

  const loadCandidatePool = async (jobId, mode, searchQ = poolSearch) => {
    try {
      const params = new URLSearchParams({ mode });
      if (searchQ) params.append('search', searchQ);
      const res = await api.get(`/interviews/jobs/${jobId}/candidates?${params.toString()}`);
      if (res.data.success) setCandidatePool(res.data.data);
    } catch (err) {
      toast.error('Failed to load candidates');
    }
  };

  const handleSelectAllFilteredCandidates = () => {
    const assignableIds = candidatePool
      .filter((c) => c.isEligible && !participants.some((p) => p.studentId === c.id))
      .map((c) => c.id);
    if (assignableIds.length > 0 && assignableIds.every((id) => selectedCandidateIds.includes(id))) {
      setSelectedCandidateIds([]);
    } else {
      setSelectedCandidateIds(assignableIds);
    }
  };

  const handleAssignParticipants = async () => {
    if (!partModalRound || selectedCandidateIds.length === 0) return;
    try {
      const res = await api.post(`/interviews/rounds/${partModalRound.id}/participants`, {
        studentIds: selectedCandidateIds,
      });
      if (res.data.success) {
        toast.success(res.data.message);
        setSelectedCandidateIds([]);
        await loadRoundParticipants(partModalRound.id);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign participants');
    }
  };

  const handleRemoveParticipant = async (participantId) => {
    try {
      const res = await api.delete(`/interviews/participants/${participantId}`);
      if (res.data.success) {
        toast.success('Participant removed');
        await loadRoundParticipants(partModalRound.id);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove participant');
    }
  };

  const openPublishConfirm = async (round) => {
    try {
      const res = await api.get(`/interviews/rounds/${round.id}/participants`);
      setPublishPreviewCount(res.data.data?.length || 0);
      setPublishConfirmRound(round);
    } catch (err) {
      setPublishPreviewCount(round.participantCount || 0);
      setPublishConfirmRound(round);
    }
  };

  const handleConfirmPublish = async () => {
    if (!publishConfirmRound) return;
    try {
      const res = await api.post(`/interviews/rounds/${publishConfirmRound.id}/publish`);
      if (res.data.success) {
        toast.success(res.data.message);
        setPublishConfirmRound(null);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to publish schedule');
    }
  };

  const handleCancelRound = async (round) => {
    if (!window.confirm(`Cancel "${round.roundName}"? Assigned students will be notified.`)) return;
    try {
      const res = await api.post(`/interviews/rounds/${round.id}/cancel`);
      if (res.data.success) {
        toast.success(res.data.message);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel round');
    }
  };

  const handleUpdateResult = async (participantId, updates) => {
    try {
      const res = await api.put(`/interviews/participants/${participantId}/result`, updates);
      if (res.data.success) {
        toast.success('Participant updated');
        fetchResultsParticipants(resultsRoundId);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update participant');
    }
  };

  const handleBulkUpdate = async (updates) => {
    if (!resultsRoundId || selectedResultIds.length === 0) return;
    try {
      const res = await api.put(`/interviews/rounds/${resultsRoundId}/results/bulk`, {
        participantIds: selectedResultIds,
        ...updates,
      });
      if (res.data.success) {
        toast.success(res.data.message);
        fetchResultsParticipants(resultsRoundId);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk update failed');
    }
  };

  const handleTogglePublishResults = async (round) => {
    try {
      const res = await api.post(`/interviews/rounds/${round.id}/publish-results`, {
        published: !round.resultsPublished,
      });
      if (res.data.success) {
        toast.success(res.data.message);
        fetchData();
      }
    } catch (err) {
      toast.error('Failed to update results visibility');
    }
  };

  const allRounds = drives.flatMap((d) => d.rounds || []);

  const statusBadge = (status) => {
    const map = {
      Draft: 'bg-slate-100 text-slate-700 border-slate-200',
      Published: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      Scheduled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
      Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
      Completed: 'bg-violet-50 text-violet-700 border-violet-200',
    };
    return (
      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${map[status] || map.Draft}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <ActiveSidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Interview Dashboard & Scheduling
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage physical interview drives, rounds, participant assignments, attendance, and results
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Create Interview Drive
          </button>
        </div>

        {/* 6 Real-Data Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
          <StatCard title="Drives" value={stats?.totalDrives ?? drives.length} icon={CalendarClock} color="indigo" />
          <StatCard title="Upcoming" value={stats?.upcomingInterviews ?? 0} icon={Clock} color="cyan" />
          <StatCard title="Completed" value={stats?.completedInterviews ?? 0} icon={CheckCircle2} color="green" />
          <StatCard title="Drafts" value={stats?.draftSchedules ?? 0} icon={Edit2} color="slate" />
          <StatCard title="Participants" value={stats?.totalParticipants ?? 0} icon={Users} color="violet" />
          <StatCard title="Pending Results" value={stats?.pendingResults ?? 0} icon={AlertCircle} color="amber" />
        </div>

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <SearchBar
              value={search}
              onChange={(v) => setSearch(v)}
              placeholder="Search company, job, drive..."
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="py-2 px-3 border border-slate-200 rounded-xl text-xs bg-white text-slate-700"
            >
              <option value="All">All Round Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Scheduled">Scheduled</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <select
              value={roundTypeFilter}
              onChange={(e) => setRoundTypeFilter(e.target.value)}
              className="py-2 px-3 border border-slate-200 rounded-xl text-xs bg-white text-slate-700"
            >
              <option value="All">All Round Types</option>
              {ROUND_TYPES.filter((t) => t !== 'Custom').map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="py-2 px-3 border border-slate-200 rounded-xl text-xs text-slate-700"
              title="From Date"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="py-2 px-3 border border-slate-200 rounded-xl text-xs text-slate-700"
              title="To Date"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { key: 'drives', label: 'Drives & Rounds', icon: CalendarClock },
            { key: 'calendar', label: 'Interview Calendar', icon: Calendar },
            { key: 'results', label: 'Results & Attendance', icon: Award },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === t.key
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <t.icon className="w-3.5 h-3.5 mr-1.5" />
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner text="Loading interview dashboard..." />
        ) : activeTab === 'drives' ? (
          <>
            {drives.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No Interview Drives Found"
                description="Create an interview drive or adjust your filters."
              />
            ) : (
              <div className="space-y-6 mb-8">
                {drives.map((drive) => (
                  <div key={drive.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-100">
                      <div>
                        <div className="flex items-center space-x-2.5">
                          <h3 className="text-base font-bold text-slate-900">{drive.title}</h3>
                          {statusBadge(drive.status)}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {drive.company} • {drive.jobTitle} • {drive.location} • {drive.salary}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {drive.status === 'Published' && (
                          <button
                            type="button"
                            onClick={() => handleDriveStatusChange(drive.id, 'In Progress')}
                            className="px-2.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold rounded-lg"
                          >
                            Start Drive
                          </button>
                        )}
                        {['Published', 'In Progress'].includes(drive.status) && (
                          <button
                            type="button"
                            onClick={() => handleDriveStatusChange(drive.id, 'Completed')}
                            className="px-2.5 py-1.5 bg-violet-50 text-violet-700 border border-violet-200 text-xs font-bold rounded-lg"
                          >
                            Mark Completed
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openAddRound(drive)}
                          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl flex items-center"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" /> Add Round
                        </button>
                      </div>
                    </div>

                    {drive.rounds.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No rounds added yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {drive.rounds.map((r, idx) => (
                          <div
                            key={r.id}
                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center space-x-2">
                                <span className="text-xs font-extrabold text-indigo-600">
                                  Round {r.roundNumber}
                                </span>
                                <span className="text-sm font-bold text-slate-900">{r.roundName}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 text-[10px] font-bold">
                                  {r.roundType}
                                </span>
                                {statusBadge(r.scheduleStatus)}
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                <span>{new Date(r.scheduledAt).toLocaleString()}</span>
                                <span>• {r.durationMinutes} mins</span>
                                <span className="inline-flex items-center">
                                  <MapPin className="w-3.5 h-3.5 mr-1 text-amber-500" /> {r.venue || 'Campus Venue'}
                                </span>
                                <span>• <strong>{r.participantCount}</strong> participant(s)</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveRound(drive, idx, -1)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === drive.rounds.length - 1}
                                onClick={() => handleMoveRound(drive, idx, 1)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openParticipantsModal(r)}
                                className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg flex items-center"
                              >
                                <Users className="w-3.5 h-3.5 mr-1" /> Participants
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditRound(r)}
                                className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg flex items-center"
                              >
                                <Edit2 className="w-3.5 h-3.5 mr-1" /> Edit
                              </button>
                              {!['Cancelled', 'Completed'].includes(r.scheduleStatus) && (
                                <button
                                  type="button"
                                  onClick={() => openPublishConfirm(r)}
                                  className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg flex items-center"
                                >
                                  <Send className="w-3.5 h-3.5 mr-1" />
                                  {r.scheduleStatus === 'Draft' ? 'Publish' : 'Re-Publish'}
                                </button>
                              )}
                              {!['Cancelled', 'Completed'].includes(r.scheduleStatus) && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelRound(r)}
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                                  title="Cancel Round"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              )}
                              {['Draft', 'Cancelled'].includes(r.scheduleStatus) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRound(r)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                  title="Delete Round"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Pending Results & Recent Activities */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-2 text-amber-600" />
                  Interviews Requiring Result Updates
                </h3>
                {!stats?.roundsRequiringResults?.length ? (
                  <p className="text-xs text-slate-500 py-6 text-center">All scheduled rounds are up to date.</p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {stats.roundsRequiringResults.map((r) => (
                      <div key={r.id} className="p-3 rounded-xl border border-amber-100 bg-amber-50/50 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-900">{r.company} — R{r.round_number}: {r.round_name}</p>
                          <p className="text-slate-500">{new Date(r.scheduled_at).toLocaleDateString()} • {r.pending_count} pending</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setResultsRoundId(r.id);
                            fetchResultsParticipants(r.id);
                            setActiveTab('results');
                          }}
                          className="px-3 py-1 bg-indigo-600 text-white font-bold rounded-lg"
                        >
                          Update
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center">
                  <Activity className="w-4 h-4 mr-2 text-indigo-600" />
                  Recent Interview Activities
                </h3>
                {!stats?.recentActivities?.length ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No recent interview audit events.</p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {stats.recentActivities.map((act) => (
                      <div key={act.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-800">{act.action.replace(/_/g, ' ')}</p>
                          <p className="text-slate-500">By {act.actorName}</p>
                        </div>
                        <span className="text-[11px] text-slate-400">{new Date(act.createdAt).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : activeTab === 'calendar' ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4">
              Chronological Interview Calendar
            </h3>
            {allRounds.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No scheduled rounds yet.</p>
            ) : (
              <div className="space-y-3">
                {[...allRounds]
                  .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
                  .map((r) => (
                    <div key={r.id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center space-x-4">
                        <div className="w-16 text-center bg-indigo-50 border border-indigo-100 rounded-xl p-2">
                          <p className="text-[10px] font-bold uppercase text-indigo-500">
                            {new Date(r.scheduledAt).toLocaleDateString('en-US', { month: 'short' })}
                          </p>
                          <p className="text-lg font-extrabold text-indigo-700 leading-none">
                            {new Date(r.scheduledAt).getDate()}
                          </p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-sm">
                            {r.company} — R{r.roundNumber}: {r.roundName} ({r.roundType})
                          </p>
                          <p className="text-slate-500">
                            {new Date(r.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({r.durationMinutes} mins) • {r.venue || 'Campus Venue'} • {r.participantCount} assigned
                          </p>
                        </div>
                      </div>
                      {statusBadge(r.scheduleStatus)}
                    </div>
                  ))}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <label className="text-xs font-bold uppercase text-slate-600">Select Round:</label>
                <select
                  value={resultsRoundId}
                  onChange={(e) => {
                    setResultsRoundId(e.target.value);
                    fetchResultsParticipants(e.target.value);
                  }}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white font-semibold"
                >
                  {allRounds.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.company} — R{r.roundNumber}: {r.roundName}
                    </option>
                  ))}
                </select>
              </div>
              {resultsRoundId && (() => {
                const currentRound = allRounds.find((r) => r.id === resultsRoundId);
                return currentRound ? (
                  <button
                    type="button"
                    onClick={() => handleTogglePublishResults(currentRound)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center ${
                      currentRound.resultsPublished
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                    {currentRound.resultsPublished ? 'Results Published (Click to Hide)' : 'Publish Results to Students'}
                  </button>
                ) : null;
              })()}
            </div>

            {selectedResultIds.length > 0 && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-indigo-900">{selectedResultIds.length} participant(s) selected</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleBulkUpdate({ attendanceStatus: 'Attended' })} className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-bold">Mark Attended</button>
                  <button type="button" onClick={() => handleBulkUpdate({ attendanceStatus: 'Absent' })} className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-bold">Mark Absent</button>
                  <button type="button" onClick={() => handleBulkUpdate({ resultStatus: 'Passed' })} className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold">Pass</button>
                  <button type="button" onClick={() => handleBulkUpdate({ resultStatus: 'Shortlisted' })} className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg font-bold">Shortlist</button>
                  <button type="button" onClick={() => handleBulkUpdate({ resultStatus: 'Rejected' })} className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-bold">Reject</button>
                </div>
              </div>
            )}

            {resultsParticipants.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No participants assigned to this round yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase font-bold">
                      <th className="py-3 px-4 w-8">
                        <input
                          type="checkbox"
                          onChange={(e) =>
                            setSelectedResultIds(
                              e.target.checked ? resultsParticipants.map((p) => p.id) : []
                            )
                          }
                        />
                      </th>
                      <th className="py-3 px-4">Roll No & Student</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4">Attendance</th>
                      <th className="py-3 px-4">Result</th>
                      <th className="py-3 px-4">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {resultsParticipants.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={selectedResultIds.includes(p.id)}
                            onChange={() =>
                              setSelectedResultIds((prev) =>
                                prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                              )
                            }
                          />
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{p.studentName}</p>
                          <p className="text-[11px] text-slate-500">{p.rollNumber}</p>
                        </td>
                        <td className="py-3 px-4">{p.department}</td>
                        <td className="py-3 px-4">
                          <select
                            value={p.attendanceStatus || 'Pending'}
                            onChange={(e) => handleUpdateResult(p.id, { attendanceStatus: e.target.value })}
                            className="px-2 py-1 border border-slate-200 rounded-lg bg-white font-semibold"
                          >
                            {ATTENDANCE_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={p.resultStatus}
                            onChange={(e) => handleUpdateResult(p.id, { resultStatus: e.target.value })}
                            className="px-2 py-1 border border-slate-200 rounded-lg bg-white font-semibold"
                          >
                            {RESULT_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            defaultValue={p.remarks}
                            onBlur={(e) => {
                              if (e.target.value !== p.remarks) {
                                handleUpdateResult(p.id, { remarks: e.target.value });
                              }
                            }}
                            placeholder="Optional remarks..."
                            className="w-full px-2.5 py-1 border border-slate-200 rounded-lg text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Create Drive + Multiple Rounds Modal */}
        <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Interview Drive (Draft)" maxWidth="max-w-3xl">
          <form onSubmit={handleCreateDrive} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Job / Placement Drive *</label>
                <select
                  required
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>{j.company} — {j.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Drive Title</label>
                <input
                  type="text"
                  value={driveTitle}
                  onChange={(e) => setDriveTitle(e.target.value)}
                  placeholder="Defaults to Company — Job"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Graduation Batch</label>
                <input
                  type="number"
                  value={driveGradYear}
                  onChange={(e) => setDriveGradYear(e.target.value)}
                  placeholder="2027"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Drive Description</label>
              <input
                type="text"
                value={driveDescription}
                onChange={(e) => setDriveDescription(e.target.value)}
                placeholder="Optional overview of the interview process..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {newRounds.map((r, idx) => (
                <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-indigo-600">Round {idx + 1}</span>
                    {newRounds.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setNewRounds(newRounds.filter((_, i) => i !== idx))}
                        className="text-rose-600 font-bold"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Round Name (e.g. Coding Round)"
                      value={r.roundName}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].roundName = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                    <select
                      value={r.roundType}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].roundType = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    >
                      {ROUND_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <input
                      type="datetime-local"
                      required
                      value={r.scheduledAt}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].scheduledAt = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  {r.roundType === 'Custom' && (
                    <input
                      type="text"
                      required
                      placeholder="Custom Round Type"
                      value={r.customRoundType}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].customRoundType = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="number"
                      min="15"
                      placeholder="Duration (mins)"
                      value={r.durationMinutes}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].durationMinutes = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Physical Venue / Room (e.g. Placement Cell)"
                      value={r.venue}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].venue = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Preparation topics (comma-separated)"
                      value={r.prepTopics}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].prepTopics = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Required documents (comma-separated)"
                      value={r.requiredDocuments}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].requiredDocuments = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Instructions for candidates..."
                    value={r.instructions}
                    onChange={(e) => {
                      const copy = [...newRounds];
                      copy[idx].instructions = e.target.value;
                      setNewRounds(copy);
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold text-slate-600">Preparation Checklist (one item per line)</span>
                      <button
                        type="button"
                        onClick={() => {
                          const copy = [...newRounds];
                          const items = SUGGESTED_CHECKLISTS[r.roundType] || SUGGESTED_CHECKLISTS.Technical;
                          copy[idx].prepChecklist = items.join('\n');
                          setNewRounds(copy);
                        }}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                      >
                        + Load Suggested ({r.roundType})
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Arrays&#10;Strings"
                      value={r.prepChecklist}
                      onChange={(e) => {
                        const copy = [...newRounds];
                        copy[idx].prepChecklist = e.target.value;
                        setNewRounds(copy);
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setNewRounds([...newRounds, emptyRound()])}
                className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl flex items-center"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Round
              </button>
              <div className="space-x-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 bg-slate-100 text-slate-600 font-bold rounded-xl">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl">
                  {submitting ? 'Saving...' : 'Save Draft Drive'}
                </button>
              </div>
            </div>
          </form>
        </Modal>

        {/* Add / Edit Round Modal */}
        <Modal
          isOpen={!!roundModal}
          onClose={() => setRoundModal(null)}
          title={roundModal?.mode === 'add' ? 'Add Interview Round' : 'Edit Interview Schedule'}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleSaveRound} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Round Name *</label>
                <input type="text" required value={roundForm.roundName} onChange={(e) => setRoundForm({ ...roundForm, roundName: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Round Type *</label>
                <select value={roundForm.roundType} onChange={(e) => setRoundForm({ ...roundForm, roundType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {ROUND_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            {roundForm.roundType === 'Custom' && (
              <input type="text" required placeholder="Custom Round Type" value={roundForm.customRoundType} onChange={(e) => setRoundForm({ ...roundForm, customRoundType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Date & Start Time *</label>
                <input type="datetime-local" required value={roundForm.scheduledAt} onChange={(e) => setRoundForm({ ...roundForm, scheduledAt: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Duration (mins)</label>
                <input type="number" min="15" value={roundForm.durationMinutes} onChange={(e) => setRoundForm({ ...roundForm, durationMinutes: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Physical Venue / Location *</label>
              <input type="text" required value={roundForm.venue} onChange={(e) => setRoundForm({ ...roundForm, venue: e.target.value })} placeholder="e.g. Computer Lab 1" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Prep Topics (comma-separated)</label>
                <input type="text" value={roundForm.prepTopics} onChange={(e) => setRoundForm({ ...roundForm, prepTopics: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">Required Documents</label>
                <input type="text" value={roundForm.requiredDocuments} onChange={(e) => setRoundForm({ ...roundForm, requiredDocuments: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">Instructions</label>
              <textarea rows={2} value={roundForm.instructions} onChange={(e) => setRoundForm({ ...roundForm, instructions: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold uppercase text-slate-700">Preparation Checklist (one per line)</label>
                <button
                  type="button"
                  onClick={() => {
                    const items = SUGGESTED_CHECKLISTS[roundForm.roundType] || SUGGESTED_CHECKLISTS.Technical;
                    setRoundForm({ ...roundForm, prepChecklist: items.join('\n') });
                  }}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                >
                  + Load Suggested ({roundForm.roundType})
                </button>
              </div>
              <textarea rows={3} value={roundForm.prepChecklist} onChange={(e) => setRoundForm({ ...roundForm, prepChecklist: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <p className="font-bold uppercase text-slate-700 text-[11px]">Reminder Settings</p>
              <div className="flex flex-wrap gap-4">
                {[
                  { key: 'remindOnPublish', label: 'Immediately on publish' },
                  { key: 'remind24h', label: '24 hours before' },
                  { key: 'remind1h', label: '1 hour before' },
                ].map((opt) => (
                  <label key={opt.key} className="inline-flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(roundForm.reminderSettings?.[opt.key])}
                      onChange={(e) =>
                        setRoundForm({
                          ...roundForm,
                          reminderSettings: {
                            ...(roundForm.reminderSettings || {}),
                            [opt.key]: e.target.checked,
                          },
                        })
                      }
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setRoundModal(null)} className="px-4 py-2 bg-slate-100 text-slate-600 font-bold rounded-xl">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl">
                {submitting ? 'Saving...' : 'Save Round'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Manage Participants Modal */}
        <Modal
          isOpen={!!partModalRound}
          onClose={() => setPartModalRound(null)}
          title={`Participants — ${partModalRound?.roundName || ''}`}
          maxWidth="max-w-5xl"
        >
          {partModalRound && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 text-xs">
              <div className="lg:col-span-2">
                <h4 className="font-bold uppercase text-slate-700 mb-2">
                  Assigned ({participants.length})
                </h4>
                {loadingParts ? (
                  <LoadingSpinner text="Loading..." />
                ) : participants.length === 0 ? (
                  <p className="text-slate-500 p-4 border border-dashed border-slate-200 rounded-xl text-center">
                    No students assigned yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {participants.map((p) => (
                      <div key={p.id} className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-900">{p.studentName}</p>
                          <p className="text-[11px] text-slate-500">{p.rollNumber} • {p.department}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveParticipant(p.id)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: 'applied', label: 'Applied' },
                      { key: 'shortlisted', label: 'Shortlisted' },
                      { key: 'eligible', label: 'Eligible' },
                      { key: 'all', label: 'Manual (All)' },
                    ].map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => {
                          setPoolMode(m.key);
                          setSelectedCandidateIds([]);
                          loadCandidatePool(partModalRound.jobId, m.key, poolSearch);
                        }}
                        className={`px-2.5 py-1 rounded-lg font-bold ${
                          poolMode === m.key
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSelectAllFilteredCandidates}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    Select All Eligible
                  </button>
                </div>

                <SearchBar
                  value={poolSearch}
                  onChange={(v) => {
                    setPoolSearch(v);
                    loadCandidatePool(partModalRound.jobId, poolMode, v);
                  }}
                  placeholder="Search roll no, name, department..."
                />

                <div className="overflow-x-auto max-h-64 border border-slate-200 rounded-xl">
                  {candidatePool.length === 0 ? (
                    <p className="text-slate-500 text-center py-6">No eligible candidates found in this filter.</p>
                  ) : (
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-500 uppercase font-bold">
                        <tr>
                          <th className="py-2 px-2.5"></th>
                          <th className="py-2 px-2.5">Roll No / Name</th>
                          <th className="py-2 px-2.5">Dept / Batch</th>
                          <th className="py-2 px-2.5">CGPA</th>
                          <th className="py-2 px-2.5">App Status</th>
                          <th className="py-2 px-2.5">Eligibility</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {candidatePool.map((c) => {
                          const already = participants.some((p) => p.studentId === c.id);
                          return (
                            <tr key={c.id} className={already ? 'bg-slate-50 opacity-60' : 'hover:bg-slate-50'}>
                              <td className="py-2 px-2.5">
                                <input
                                  type="checkbox"
                                  disabled={already || !c.isEligible}
                                  checked={selectedCandidateIds.includes(c.id)}
                                  onChange={() =>
                                    setSelectedCandidateIds((prev) =>
                                      prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                                    )
                                  }
                                />
                              </td>
                              <td className="py-2 px-2.5">
                                <p className="font-bold text-slate-900">{c.name}</p>
                                <p className="text-slate-500">{c.rollNumber}</p>
                              </td>
                              <td className="py-2 px-2.5">{c.department} {c.graduationYear ? `(${c.graduationYear})` : ''}</td>
                              <td className="py-2 px-2.5 font-bold">{c.cgpa}</td>
                              <td className="py-2 px-2.5">{c.applicationStatus}</td>
                              <td className="py-2 px-2.5">
                                <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${c.isEligible ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                                  {already ? 'Assigned' : c.isEligible ? 'Eligible' : 'Ineligible'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAssignParticipants}
                    disabled={selectedCandidateIds.length === 0}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl disabled:opacity-50"
                  >
                    Assign Selected ({selectedCandidateIds.length})
                  </button>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* Publish Confirmation Modal */}
        <Modal
          isOpen={!!publishConfirmRound}
          onClose={() => setPublishConfirmRound(null)}
          title="Confirm Schedule Publication"
        >
          {publishConfirmRound && (
            <div className="space-y-4 text-xs">
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-1.5">
                <p className="font-bold text-slate-900 text-sm">
                  {publishConfirmRound.company} — {publishConfirmRound.roundName} ({publishConfirmRound.roundType})
                </p>
                <p><strong>Date & Time:</strong> {new Date(publishConfirmRound.scheduledAt).toLocaleString()}</p>
                <p><strong>Duration:</strong> {publishConfirmRound.durationMinutes} minutes</p>
                <p><strong>Physical Venue:</strong> {publishConfirmRound.venue || 'Campus Placement Cell'}</p>
                <p><strong>Affected Students:</strong> <span className="font-extrabold text-indigo-700">{publishPreviewCount} assigned participant(s)</span></p>
              </div>
              <p className="text-slate-600">
                Publishing will make this schedule visible to all assigned students and send automated email & in-app notifications.
              </p>
              <div className="flex justify-end space-x-2">
                <button type="button" onClick={() => setPublishConfirmRound(null)} className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl">
                  Cancel
                </button>
                <button type="button" onClick={handleConfirmPublish} className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl">
                  Confirm & Publish
                </button>
              </div>
            </div>
          )}
        </Modal>
      </main>
    </div>
  );
};

export default AdminInterviews;
