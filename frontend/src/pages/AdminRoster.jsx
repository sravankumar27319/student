import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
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
  Eye,
  CheckCircle2,
  Clock,
  Building2,
} from 'lucide-react';
import toast from 'react-hot-toast';

const AdminRoster = () => {
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState({
    totalRoster: 0,
    registeredCount: 0,
    unregisteredCount: 0,
    registrationPercentage: 0,
    byDepartment: [],
  });
  const [filterOptions, setFilterOptions] = useState({ sections: [], batches: [] });
  const [loading, setLoading] = useState(true);

  const [department, setDepartment] = useState('All');
  const [statusTab, setStatusTab] = useState('all');
  const [search, setSearch] = useState('');
  const [section, setSection] = useState('All');
  const [batch, setBatch] = useState('All');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1, limit: 15 });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    fetchRoster();
  }, [department, statusTab, search, section, batch, page]);

  const fetchRoster = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page, limit: 15, status: statusTab });
      if (department !== 'All') params.append('department', department);
      if (search) params.append('search', search);
      if (section !== 'All') params.append('section', section);
      if (batch !== 'All') params.append('graduationYear', batch);

      const [listRes, globalStatsRes] = await Promise.all([
        api.get(`/roster?${params.toString()}`),
        api.get('/roster/stats'),
      ]);

      if (listRes.data.success) {
        setRecords(listRes.data.data);
        setFilterOptions(listRes.data.filters || { sections: [], batches: [] });
        setPagination(listRes.data.pagination);
      }
      if (globalStatsRes.data.success) {
        setStats(globalStatsRes.data.data);
      }
    } catch (err) {
      toast.error('Failed to load college roster');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams({ status: statusTab });
      if (department !== 'All') params.append('department', department);
      if (search) params.append('search', search);
      if (section !== 'All') params.append('section', section);
      if (batch !== 'All') params.append('graduationYear', batch);

      const res = await api.get(`/roster/export?${params.toString()}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `college-roster-${department}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to export CSV');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              College-Wide Student Roster
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Monitor official department rosters and registration coverage across all departments
            </p>
          </div>
          <div className="flex items-center space-x-2.5">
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
              <Upload className="w-4 h-4 mr-1.5" /> Import Roster CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
          <StatCard title="Total Roster" value={stats.totalRoster || 0} icon={Users} color="indigo" />
          <StatCard title="Registered" value={stats.registeredCount || 0} icon={UserCheck} color="green" />
          <StatCard title="Not Registered" value={stats.unregisteredCount || 0} icon={UserX} color="amber" />
          <StatCard title="Registration %" value={`${stats.registrationPercentage || 0}%`} icon={Percent} color="violet" />
        </div>

        {/* Department Drill-Down Cards */}
        {stats.byDepartment && stats.byDepartment.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-6">
            {stats.byDepartment.map((d) => {
              const isSelected = department === d.department;
              return (
                <button
                  key={d.departmentId}
                  type="button"
                  onClick={() => {
                    setDepartment(isSelected ? 'All' : d.department);
                    setPage(1);
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-extrabold text-indigo-600 flex items-center">
                      <Building2 className="w-3.5 h-3.5 mr-1" /> {d.departmentCode}
                    </span>
                    <span className="text-[11px] font-bold text-slate-700">{d.registrationPercentage}%</span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 truncate">{d.department}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {d.registeredCount}/{d.totalRoster} registered
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <SearchBar
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search name or roll no..."
            />
            <select
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700"
            >
              <option value="All">All Departments</option>
              {(stats.byDepartment || []).map((d) => (
                <option key={d.departmentId} value={d.department}>{d.department}</option>
              ))}
            </select>
            <select
              value={statusTab}
              onChange={(e) => {
                setStatusTab(e.target.value);
                setPage(1);
              }}
              className="py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="registered">Registered</option>
              <option value="unregistered">Not Registered</option>
            </select>
            <select
              value={batch}
              onChange={(e) => {
                setBatch(e.target.value);
                setPage(1);
              }}
              className="py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700"
            >
              <option value="All">All Batches</option>
              {filterOptions.batches.map((b) => (
                <option key={b} value={b}>Batch {b}</option>
              ))}
            </select>
            <select
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                setPage(1);
              }}
              className="py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-700"
            >
              <option value="All">All Sections</option>
              {filterOptions.sections.map((s) => (
                <option key={s} value={s}>Section {s}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading college roster..." />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No Roster Records Found"
            description="Import official student CSVs or adjust your filters."
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase tracking-wider font-bold">
                    <th className="py-3.5 px-4">Roll No & Student</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">Batch / Section</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {records.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900">{st.studentName}</p>
                        <p className="text-[11px] text-slate-500">{st.rollNumber} • {st.email}</p>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {st.department}
                      </td>
                      <td className="py-3.5 px-4">
                        {st.graduationYear} • Sec {st.section}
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
                  ))}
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
        />

        <Modal
          isOpen={!!selectedStudent}
          onClose={() => setSelectedStudent(null)}
          title={selectedStudent?.studentName || 'Student Details'}
        >
          {selectedStudent && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p><strong>Roll Number:</strong> {selectedStudent.rollNumber}</p>
                <p><strong>Department:</strong> {selectedStudent.department}</p>
                <p><strong>Batch:</strong> {selectedStudent.graduationYear}</p>
                <p><strong>Section:</strong> {selectedStudent.section}</p>
                <p className="col-span-2"><strong>Official Email:</strong> {selectedStudent.email}</p>
              </div>
              {selectedStudent.isRegistered ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1">
                  <p className="font-bold text-emerald-800">Registered Account Linked</p>
                  <p><strong>Email:</strong> {selectedStudent.account?.email}</p>
                  <p><strong>CGPA:</strong> {selectedStudent.account?.cgpa ?? 'N/A'}</p>
                  <p><strong>Applications:</strong> {selectedStudent.account?.applicationsCount || 0}</p>
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="font-bold text-amber-800">Not Registered</p>
                  <p className="text-amber-700 mt-1">Student has not created a portal account yet.</p>
                </div>
              )}
            </div>
          )}
        </Modal>
      </main>
    </div>
  );
};

export default AdminRoster;
