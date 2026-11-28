import React, { useState, useEffect } from 'react';
import api, { resolveApiUrl } from '../services/api';
import Sidebar from '../components/Sidebar';
import SearchBar from '../components/SearchBar';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import {
  Users,
  Eye,
  FileText,
  Mail,
  Phone,
  BookOpen,
  Award,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';

const Students = () => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [minCgpa, setMinCgpa] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1, limit: 10 });

  // Student Drilldown Modal
  const [selectedStudent, setSelectedStudent] = useState(null);

  useEffect(() => {
    fetchStudents();
  }, [search, department, minCgpa, page]);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page,
        limit: 10,
      });

      if (search) params.append('search', search);
      if (department) params.append('department', department);
      if (minCgpa) params.append('minCgpa', minCgpa);

      const res = await api.get(`/admin/students?${params.toString()}`);
      if (res.data.success) {
        setStudents(res.data.data);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error('Error fetching students:', err);
      toast.error('Failed to load students');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />

      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Registered Students Directory
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Search, filter by academic department or CGPA, and drill-down into candidate profiles
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <SearchBar
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Search name, email, roll number..."
              />
            </div>

            <div>
              <select
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setPage(1);
                }}
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
              >
                <option value="">All Departments</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Information Technology">Information Technology</option>
                <option value="Electronics & Communication">Electronics & Communication</option>
                <option value="Data Science">Data Science</option>
                <option value="Mechanical Engineering">Mechanical Engineering</option>
                <option value="Electrical Engineering">Electrical Engineering</option>
              </select>
            </div>

            <div>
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
                placeholder="Filter by Min CGPA (e.g. 8.0)..."
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
              />
            </div>
          </div>
        </div>

        {/* Students Table */}
        {loading ? (
          <LoadingSpinner text="Loading student records..." />
        ) : students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students found"
            description="No registered students match your current search or filter filters."
            actionLabel="Clear Filters"
            onAction={() => {
              setSearch('');
              setDepartment('');
              setMinCgpa('');
            }}
          />
        ) : (
          <div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-500 uppercase tracking-wider font-bold">
                    <th className="py-3.5 px-4">Student Name</th>
                    <th className="py-3.5 px-4">Roll Number</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">CGPA</th>
                    <th className="py-3.5 px-4 text-center">Applications</th>
                    <th className="py-3.5 px-4 text-center">Placed / Offer</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {students.map((student) => (
                    <tr key={student._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900 text-sm">{student.name}</p>
                        <p className="text-slate-500 text-[11px]">{student.email}</p>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {student.rollNumber || 'N/A'}
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-700">
                        {student.department || 'N/A'}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-900 px-2 py-0.5 rounded bg-slate-100">
                          {student.cgpa ? student.cgpa.toFixed(2) : '0.00'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {student.applicationsCount || 0}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {student.isSelected ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                            Placed
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px] font-medium">In Process</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(student)}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1.5" />
                          View Profile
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
              onPageChange={(newPage) => setPage(newPage)}
              totalItems={pagination.total}
              limit={pagination.limit}
            />
          </div>
        )}
      </main>

      {/* Student Profile Drilldown Modal */}
      <Modal
        isOpen={!!selectedStudent}
        onClose={() => setSelectedStudent(null)}
        title="Student Profile & Applications"
        maxWidth="max-w-3xl"
      >
        {selectedStudent && (
          <div className="space-y-6">
            {/* Header info */}
            <div className="flex items-start justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedStudent.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Roll No: <strong>{selectedStudent.rollNumber || 'N/A'}</strong> • {selectedStudent.department}
                </p>
                <p className="text-xs text-slate-500">
                  College: {selectedStudent.college || 'Apex Institute of Technology'} (Class of {selectedStudent.graduationYear || '2026'})
                </p>
              </div>

              <div className="text-right">
                <span className="text-xs text-slate-500 block">Cumulative CGPA</span>
                <span className="text-2xl font-black text-indigo-600">
                  {selectedStudent.cgpa ? selectedStudent.cgpa.toFixed(2) : '0.00'}
                </span>
              </div>
            </div>

            {/* Contact & Resume links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
                <p className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  Contact Information
                </p>
                <p className="flex items-center text-slate-700">
                  <Mail className="w-3.5 h-3.5 text-slate-400 mr-2" />
                  {selectedStudent.email}
                </p>
                <p className="flex items-center text-slate-700">
                  <Phone className="w-3.5 h-3.5 text-slate-400 mr-2" />
                  {selectedStudent.phone || 'No phone provided'}
                </p>
              </div>

              <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2">
                <p className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  Student Resume
                </p>
                {selectedStudent.resume && selectedStudent.resume.url ? (
                  <a
                    href={resolveApiUrl(selectedStudent.resume.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 mr-1.5" />
                    Open {selectedStudent.resume.originalName || 'Resume Document'}
                  </a>
                ) : (
                  <p className="text-slate-400 italic">No resume uploaded</p>
                )}
              </div>
            </div>

            {/* Skills */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Candidate Skills
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedStudent.skills && selectedStudent.skills.length > 0 ? (
                  selectedStudent.skills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-medium"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400 italic">No skills listed</span>
                )}
              </div>
            </div>

            {/* Applications List */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Job Applications ({selectedStudent.applications?.length || 0})
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {selectedStudent.applications && selectedStudent.applications.length > 0 ? (
                  selectedStudent.applications.map((app) => (
                    <div
                      key={app._id}
                      className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-800">{app.jobId?.title || 'Job'}</p>
                        <p className="text-[11px] text-slate-500">{app.jobId?.company}</p>
                      </div>
                      <StatusBadge status={app.status} />
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">No applications logged yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Students;
