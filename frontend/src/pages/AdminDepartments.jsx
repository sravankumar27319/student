import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import { Building2, Plus, Users, UserCog, Edit2, Eye, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminDepartments = () => {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [formData, setFormData] = useState({ name: '', code: '', description: '' });
  const [submitting, setSubmitting] = useState(false);

  const [overviewDept, setOverviewDept] = useState(null);
  const [assignDept, setAssignDept] = useState(null);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '', phone: '' });

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/departments');
      if (res.data.success) setDepartments(res.data.data);
    } catch (err) {
      toast.error('Failed to load departments');
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingDept(null);
    setFormData({ name: '', code: '', description: '' });
    setModalOpen(true);
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    setFormData({ name: dept.name, code: dept.code, description: dept.description || '' });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingDept) {
        const res = await api.put(`/admin/departments/${editingDept.id}`, formData);
        if (res.data.success) toast.success('Department updated');
      } else {
        const res = await api.post('/admin/departments', formData);
        if (res.data.success) toast.success('Department created');
      }
      setModalOpen(false);
      fetchDepartments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save department');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignAdmin = async (e) => {
    e.preventDefault();
    if (!assignDept) return;
    setSubmitting(true);
    try {
      const res = await api.post('/admin/department-admins', {
        ...adminForm,
        departmentId: assignDept.id,
      });
      if (res.data.success) {
        toast.success(res.data.message);
        setAssignDept(null);
        setAdminForm({ name: '', email: '', password: '', phone: '' });
        fetchDepartments();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign Department Admin');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Academic Departments
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage departments, roster coverage, and assign Department Admins
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Add Department
          </button>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading departments..." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{dept.name}</h3>
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded mt-0.5">
                          {dept.code}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(dept)}
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                      title="Edit Department"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mb-4 line-clamp-2">
                    {dept.description || 'No description provided.'}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-slate-50 rounded-xl p-2 text-center">
                      <p className="font-extrabold text-slate-900">{dept.totalRoster || 0}</p>
                      <p className="text-[10px] text-slate-500">Roster</p>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-2 text-center">
                      <p className="font-extrabold text-emerald-700">{dept.registrationPercentage || 0}%</p>
                      <p className="text-[10px] text-emerald-600">Reg %</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2 text-center">
                      <p className="font-extrabold text-slate-900">{dept.adminCount || 0}</p>
                      <p className="text-[10px] text-slate-500">Admins</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOverviewDept(dept)}
                      className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" /> Overview
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignDept(dept)}
                      className="flex-1 py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl flex items-center justify-center"
                    >
                      <UserPlus className="w-3.5 h-3.5 mr-1" /> Assign Admin
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create / Edit Department Modal */}
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingDept ? 'Edit Department' : 'Create New Department'}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Department Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Department Code *
              </label>
              <input
                type="text"
                required
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div className="flex justify-end space-x-3 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl">
                {submitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Assign Department Admin Modal */}
        <Modal
          isOpen={!!assignDept}
          onClose={() => setAssignDept(null)}
          title={`Assign Admin to ${assignDept?.name || ''}`}
        >
          <form onSubmit={handleAssignAdmin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={adminForm.name}
                onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={adminForm.email}
                onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Temporary Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={adminForm.password}
                onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div className="flex justify-end space-x-3 pt-2">
              <button type="button" onClick={() => setAssignDept(null)} className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl">
                {submitting ? 'Assigning...' : 'Create & Assign'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Department Overview Modal */}
        <Modal
          isOpen={!!overviewDept}
          onClose={() => setOverviewDept(null)}
          title={`${overviewDept?.name || ''} (${overviewDept?.code || ''}) Overview`}
        >
          {overviewDept && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                  <p className="text-lg font-extrabold text-slate-900">{overviewDept.totalRoster || 0}</p>
                  <p className="text-[10px] text-slate-500 uppercase">Roster</p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                  <p className="text-lg font-extrabold text-emerald-700">{overviewDept.registeredCount || 0}</p>
                  <p className="text-[10px] text-emerald-600 uppercase">Registered</p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                  <p className="text-lg font-extrabold text-amber-700">{overviewDept.unregisteredCount || 0}</p>
                  <p className="text-[10px] text-amber-600 uppercase">Pending</p>
                </div>
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-center">
                  <p className="text-lg font-extrabold text-indigo-700">{overviewDept.registrationPercentage || 0}%</p>
                  <p className="text-[10px] text-indigo-600 uppercase">Coverage</p>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wider mb-2">Assigned Department Admins</h4>
                {overviewDept.assignedAdmins?.length ? (
                  <div className="space-y-2">
                    {overviewDept.assignedAdmins.map((a) => (
                      <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-900">{a.name}</p>
                          <p className="text-slate-500">{a.email}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${a.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                          {a.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">No Department Admin assigned yet.</p>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Link
                  to="/admin/roster"
                  className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl"
                >
                  Open Student Roster →
                </Link>
              </div>
            </div>
          )}
        </Modal>
      </main>
    </div>
  );
};

export default AdminDepartments;
