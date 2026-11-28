import React, { useState, useEffect } from 'react';
import api, { resolveApiUrl } from '../services/api';
import DeptSidebar from '../components/DeptSidebar';
import StatCard from '../components/StatCard';
import SearchBar from '../components/SearchBar';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import RosterImportModal from '../components/RosterImportModal';
import {
  Users,
  UserCheck,
  UserX,
  Percent,
  Upload,
  Download,
  Mail,
  Eye,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';

const DepartmentStudents = () => {
  const [records, setRecords] = useState([]);
  const [departmentName, setDepartmentName] = useState('');
  const [stats, setStats] = useState({
    totalRoster: 0,
    registeredCount: 0,
    unregisteredCount: 0,
    registrationPercentage: 0,
  });
  const [filterOptions, setFilterOptions] = useState({ sections: [], batches: [] });
  const [loading, setLoading] = useState(true);

  const [statusTab, setStatusTab] = useState('all');
  const [search, setSearch] = useState('');
  const [section, setSection] = useState('All');
  const [batch, setBatch] = useState('All');
  const [minCgpa, setMinCgpa] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1, limit: 15 });

  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);

  useEffect(() => {
    fetchRoster();
  }, [statusTab, search, section, batch, minCgpa, page]);

  const fetchRoster = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page, limit: 15, status: statusTab });
      if (search) params.append('search', search);
      if (section !== 'All') params.append('section', section);
      if (batch !== 'All') params.append('graduationYear', batch);
      if (minCgpa) params.append('minCgpa', minCgpa);

      const res = await api.get(`/roster?${params.toString()}`);
      if (res.data.success) {
        setRecords(res.data.data);
        setDepartmentName(res.data.department || '');
        setStats(res.data.stats || {});
        setFilterOptions(res.data.filters || { sections: [], batches: [] });
        setPagination(res.data.pagination);
        setSelectedIds([]);
      }
    } catch (err) {
      toast.error('Failed to load department roster');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams({ status: statusTab });
      if (search) params.append('search', search);
      if (section !== 'All') params.append('section', section);
      if (batch !== 'All') params.append('graduationYear', batch);
      if (minCgpa) params.append('minCgpa', minCgpa);

      const res = await api.get(`/roster/export?${params.toString()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${departmentName || 'department'}-roster.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to export CSV');
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllUnregistered = () => {
    const unregIds = records.filter((r) => !r.isRegistered).map((r) => r.id);
    if (unregIds.length > 0 && unregIds.every((id) => selectedIds.includes(id))) {
      setSelectedIds([]);
    } else {
      setSelectedIds(unregIds);
    }
  };

  const handleSendReminders = async () => {
    if (selectedIds.length === 0) return;
    try {
      setSendingReminders(true);
      const res = await api.post('/roster/remind', { rosterIds: selectedIds });
      if (res.data.success) {
        toast.success(res.data.message);
        setSelectedIds([]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reminders');
    } finally {
      setSendingReminders(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <DeptSidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {departmentName ? `${departmentName} Student Roster` : 'Department Student Roster'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Official department roster matched against registered placement portal accounts
            </p>
          </div>
          <div className="flex items-center space-x-2.5">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleSendReminders}
                disabled={sendingReminders}
                className="px-3.5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center"
              >
                <Mail className="w-4 h-4 mr-1.5" />
                Remind Selected ({selectedIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl shadow-sm flex items-center"
            >
              <Download className="w-4 h-4 mr-1.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center"
            >
              <Upload className="w-4 h-4 mr-1.5" /> Import CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
          <StatCard title="Total Roster" value={stats.totalRoster || 0} icon={Users} color="indigo" />
          <StatCard title="Registered" value={stats.registeredCount || 0} icon={UserCheck} color="green" />
          <StatCard title="Not Registered" value={stats.unregisteredCount || 0} icon={UserX} color="amber" />
          <StatCard
            title="Registration %"
            value={`${stats.registrationPercentage || 0}%`}
            icon={Percent}
            color="violet"
          />
        </div>

        {/* Tabs */}
        <div className="flex space-x-2 mb-4">
          {[
            { key: 'all', label: `All Students (${stats.totalRoster || 0})` },
            { key: 'registered', label: `Registered (${stats.registeredCount || 0})` },
            { key: 'unregistered', label: `Not Registered (${stats.unregisteredCount || 0})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusTab(tab.key);
                setPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                statusTab === tab.key
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search name or roll number..."
            />
            <select
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                setPage(1);
              }}
              className="py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Sections</option>
              {filterOptions.sections.map((s) => (
                <option key={s} value={s}>Section {s}</option>
              ))}
            </select>
            <select
              value={batch}
              onChange={(e) => {
                setBatch(e.target.value);
                setPage(1);
              }}
              className="py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Batches</option>
              {filterOptions.batches.map((b) => (
                <option key={b} value={b}>Batch {b}</option>
              ))}
            </select>
            <input
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={minCgpa}
              onChange={(e) => {
                setMinCgpa(e.target.value);
                setPage(1);
              }}
              placeholder="Min CGPA"
              className="py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading department roster..." />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No Roster Records Found"
            description="Import your department's official student CSV or adjust your filters."
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase tracking-wider font-bold">
                    <th className="py-3.5 px-4 w-10">
                      <input
                        type="checkbox"
                        onChange={toggleSelectAllUnregistered}
                        title="Select all unregistered on this page"
                        className="rounded border-slate-300 text-indigo-600"
                      />
                    </th>
                    <th className="py-3.5 px-4">Roll No & Student</th>
                    <th className="py-3.5 px-4">Batch / Section</th>
                    <th className="py-3.5 px-4 text-center">CGPA</th>
                    <th className="py-3.5 px-4 text-center">Account Status</th>
                    <th className="py-3.5 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {records.map((st) => {
                    const effectiveCgpa = st.account?.cgpa ?? st.cgpa;
                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          {!st.isRegistered && (
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(st.id)}
                              onChange={() => toggleSelect(st.id)}
                              className="rounded border-slate-300 text-indigo-600"
                            />
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900">{st.studentName}</p>
                          <p className="text-[11px] text-slate-500">{st.rollNumber} • {st.email}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-800">{st.graduationYear}</span>
                          <span className="ml-2 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                            Sec {st.section}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold">
                          {effectiveCgpa !== null && effectiveCgpa !== undefined ? effectiveCgpa : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {st.isRegistered ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Registered
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Clock className="w-3.5 h-3.5 mr-1" /> Not Registered
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(st)}
                            className="inline-flex items-center px-2.5 py-1 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" /> View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={page}
              totalPages={pagination.pages}
              onPageChange={(p) => setPage(p)}
            />
          </>
        )}

        <RosterImportModal
          isOpen={importOpen}
          onClose={() => setImportOpen(false)}
          onImported={fetchRoster}
          departmentLabel={departmentName}
        />

        <Modal
          isOpen={!!selectedStudent}
          onClose={() => setSelectedStudent(null)}
          title={selectedStudent?.studentName || 'Student Details'}
        >
          {selectedStudent && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p><strong>Roll Number:</strong> {selectedStudent.rollNumber}</p>
                <p><strong>Department:</strong> {selectedStudent.department}</p>
                <p><strong>Batch:</strong> {selectedStudent.graduationYear}</p>
                <p><strong>Section:</strong> {selectedStudent.section}</p>
                <p className="col-span-2"><strong>Official Email:</strong> {selectedStudent.email}</p>
              </div>
              {selectedStudent.isRegistered ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1.5">
                  <p className="font-bold text-emerald-800">Portal Account Linked</p>
                  <p><strong>Account Email:</strong> {selectedStudent.account?.email}</p>
                  <p><strong>CGPA:</strong> {selectedStudent.account?.cgpa ?? 'N/A'}</p>
                  <p><strong>Applications Submitted:</strong> {selectedStudent.account?.applicationsCount || 0}</p>
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="font-bold text-amber-800">Not Yet Registered</p>
                  <p className="text-amber-700 mt-1">
                    This student is in the official roster but has not created an account yet.
                  </p>
                </div>
              )}
            </div>
          )}
        </Modal>
      </main>
    </div>
  );
};

export default DepartmentStudents;
