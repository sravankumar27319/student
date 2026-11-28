import React, { useState, useEffect } from 'react';
import api from '../services/api';
import Sidebar from '../components/Sidebar';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import {
  UserCog,
  Plus,
  ShieldCheck,
  Power,
  Edit2,
  KeyRound,
  Activity,
  Building2,
} from 'lucide-react';
import toast from 'react-hot-toast';

const TARGET_DEPARTMENTS = [
  { code: 'CSE', name: 'Computer Science' },
  { code: 'ECE', name: 'Electronics & Communication' },
  { code: 'EEE', name: 'Electrical Engineering' },
  { code: 'IT', name: 'Information Technology' },
  { code: 'AIML', name: 'Artificial Intelligence & Machine Learning' },
];

const AdminDepartmentAdmins = () => {
  const [admins, setAdmins] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    departmentId: '',
    phone: '',
  });

  const [editAdmin, setEditAdmin] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '', departmentId: '' });

  const [resetAdmin, setResetAdmin] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const [activityAdmin, setActivityAdmin] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [adminsRes, deptsRes] = await Promise.all([
        api.get('/admin/department-admins'),
        api.get('/admin/departments'),
      ]);
      if (adminsRes.data.success) setAdmins(adminsRes.data.data);
      if (deptsRes.data.success) {
        setDepartments(deptsRes.data.data);
        if (deptsRes.data.data.length > 0 && !formData.departmentId) {
          setFormData((prev) => ({ ...prev, departmentId: deptsRes.data.data[0].id }));
        }
      }
    } catch (err) {
      toast.error('Failed to load department admins');
    } finally {
      setLoading(false);
    }
  };

  const openCreateForDept = (deptCode) => {
    const matched = departments.find((d) => d.code?.toUpperCase() === deptCode);
    setFormData({
      name: '',
      email: '',
      password: '',
      departmentId: matched?.id || departments[0]?.id || '',
      phone: '',
    });
    setModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/admin/department-admins', formData);
      if (res.data.success) {
        toast.success(res.data.message);
        setModalOpen(false);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create Department Admin');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editAdmin) return;
    setSubmitting(true);
    try {
      const res = await api.put(`/admin/department-admins/${editAdmin.id}`, editForm);
      if (res.data.success) {
        toast.success(res.data.message);
        setEditAdmin(null);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update admin');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetAdmin) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/admin/department-admins/${resetAdmin.id}/reset-password`, {
        newPassword,
      });
      if (res.data.success) {
        toast.success(res.data.message);
        setResetAdmin(null);
        setNewPassword('');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset credentials');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewActivity = async (admin) => {
    setActivityAdmin(admin);
    try {
      const res = await api.get(`/admin/department-admins/${admin.id}/activity`);
      if (res.data.success) setActivityLogs(res.data.data);
    } catch (err) {
      toast.error('Failed to load activity');
    }
  };

  const handleToggleStatus = async (admin) => {
    try {
      const res = await api.patch(`/admin/department-admins/${admin.id}/status`);
      if (res.data.success) {
        toast.success(res.data.message);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />
      <main className="flex-1 min-w-0 lg:ml-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-8 max-w-7xl w-full">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Department Admin Details
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Department-wise view of CSE, ECE, EEE, IT, and AIML coordinator accounts (passwords are securely hashed and never displayed)
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateForDept('CSE')}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Create Dept Admin
          </button>
        </div>

        {loading ? (
          <LoadingSpinner text="Loading department-wise admin details..." />
        ) : (
          <div className="space-y-6">
            {TARGET_DEPARTMENTS.map((deptInfo) => {
              const deptAdmins = admins.filter(
                (a) =>
                  a.departmentCode?.toUpperCase() === deptInfo.code ||
                  a.department?.toLowerCase() === deptInfo.name.toLowerCase()
              );

              return (
                <section
                  key={deptInfo.code}
                  className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
                >
                  <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center space-x-3">
                      <span className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-extrabold tracking-wider">
                        {deptInfo.code}
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 flex items-center">
                          <Building2 className="w-4 h-4 mr-1.5 text-indigo-600" />
                          {deptInfo.name}
                        </h2>
                        <p className="text-[11px] text-slate-500">
                          {deptAdmins.length} assigned coordinator account(s)
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openCreateForDept(deptInfo.code)}
                      className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl flex items-center"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add {deptInfo.code} Admin
                    </button>
                  </div>

                  {deptAdmins.length === 0 ? (
                    <div className="px-6 py-6 text-xs text-slate-500 flex items-center justify-between">
                      <span>No Department Admin assigned to {deptInfo.code} yet.</span>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50/40 text-slate-500 uppercase tracking-wider font-bold">
                            <th className="py-3 px-4">Department</th>
                            <th className="py-3 px-4">Admin Name</th>
                            <th className="py-3 px-4">Admin Login ID</th>
                            <th className="py-3 px-4 text-center">Dept Code</th>
                            <th className="py-3 px-4 text-center">Account Status</th>
                            <th className="py-3 px-4">Created Date</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {deptAdmins.map((adm) => (
                            <tr key={adm.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3.5 px-4 font-semibold text-slate-800">
                                {adm.department}
                              </td>
                              <td className="py-3.5 px-4 font-bold text-slate-900">
                                {adm.name}
                              </td>
                              <td className="py-3.5 px-4 text-indigo-700 font-medium">
                                {adm.email}
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold border border-indigo-100">
                                  <ShieldCheck className="w-3 h-3 mr-1" />
                                  {adm.departmentCode || deptInfo.code}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                {adm.isActive !== false ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Active
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                    Inactive
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                                {adm.createdAt ? new Date(adm.createdAt).toLocaleDateString() : '—'}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center space-x-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditAdmin(adm);
                                      setEditForm({
                                        name: adm.name,
                                        phone: adm.phone || '',
                                        departmentId: adm.departmentId || departments[0]?.id || '',
                                      });
                                    }}
                                    className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                                    title="Edit Details"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setResetAdmin(adm)}
                                    className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg"
                                    title="Reset Password"
                                  >
                                    <KeyRound className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleViewActivity(adm)}
                                    className="p-1.5 text-slate-500 hover:text-violet-600 hover:bg-violet-50 rounded-lg"
                                    title="Account Activity"
                                  >
                                    <Activity className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(adm)}
                                    className="inline-flex items-center px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    <Power className="w-3.5 h-3.5 mr-1" />
                                    {adm.isActive !== false ? 'Deactivate' : 'Activate'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {/* Create Modal */}
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create Department Admin">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Admin Name *</label>
              <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Admin Login ID (Email) *</label>
              <input type="email" required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="dept.admin@university.edu" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Initial Password (min 6 chars) *</label>
              <input type="password" required minLength={6} value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Assigned Department *</label>
              <select required value={formData.departmentId} onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white">
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Phone</label>
              <input type="text" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div className="flex justify-end space-x-3 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl">
                {submitting ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Edit Details Modal */}
        <Modal isOpen={!!editAdmin} onClose={() => setEditAdmin(null)} title="Update Department Admin">
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Admin Name *</label>
              <input type="text" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Assigned Department *</label>
              <select required value={editForm.departmentId} onChange={(e) => setEditForm({ ...editForm, departmentId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white">
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Phone</label>
              <input type="text" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div className="flex justify-end space-x-3 pt-2">
              <button type="button" onClick={() => setEditAdmin(null)} className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl">
                {submitting ? 'Updating...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Reset Credentials Modal */}
        <Modal isOpen={!!resetAdmin} onClose={() => setResetAdmin(null)} title={`Reset Password for ${resetAdmin?.name || ''}`}>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-xs text-slate-500">
              Set a new temporary password for <strong>{resetAdmin?.email}</strong>. This action is securely hashed and logged.
            </p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">New Password (min 6 chars) *</label>
              <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div className="flex justify-end space-x-3 pt-2">
              <button type="button" onClick={() => setResetAdmin(null)} className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-bold text-white bg-amber-600 rounded-xl">
                {submitting ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Account Activity Modal */}
        <Modal isOpen={!!activityAdmin} onClose={() => setActivityAdmin(null)} title={`Account Activity: ${activityAdmin?.name || ''}`}>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {activityLogs.length === 0 ? (
              <p className="text-slate-500 text-center py-6">No recorded activity for this account yet.</p>
            ) : (
              activityLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-800">{log.action.replace(/_/g, ' ')}</p>
                    <p className="text-slate-500">By {log.actorName}</p>
                  </div>
                  <span className="text-[11px] text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        </Modal>
      </main>
    </div>
  );
};

export default AdminDepartmentAdmins;
