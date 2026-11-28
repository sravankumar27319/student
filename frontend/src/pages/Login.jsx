import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  GraduationCap,
  Lock,
  Mail,
  Hash,
  Building2,
  ArrowRight,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

const DEPARTMENTS = [
  { code: 'CSE', label: 'CSE — Computer Science' },
  { code: 'ECE', label: 'ECE — Electronics & Communication' },
  { code: 'EEE', label: 'EEE — Electrical Engineering' },
  { code: 'IT', label: 'IT — Information Technology' },
  { code: 'AIML', label: 'AIML — AI & Machine Learning' },
];

const Login = () => {
  const [loginType, setLoginType] = useState('STUDENT'); // STUDENT | DEPARTMENT_ADMIN | MAIN_ADMIN
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) return;

    const payload =
      loginType === 'STUDENT'
        ? { loginType: 'STUDENT', rollNumber: rollNumber.trim(), department, password }
        : loginType === 'DEPARTMENT_ADMIN'
        ? { loginType: 'DEPARTMENT_ADMIN', email: email.trim(), department, password }
        : { loginType: 'MAIN_ADMIN', email: email.trim(), password };

    setLoading(true);
    const res = await login(payload);
    setLoading(false);

    if (res.success) {
      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else if (res.user.role === 'MAIN_ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else if (res.user.role === 'DEPARTMENT_ADMIN') {
        navigate('/department/dashboard', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <GraduationCap className="w-8 h-8" />
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl font-extrabold text-slate-900 tracking-tight">
          Placement Management System
        </h2>
        <p className="mt-1 text-center text-sm text-slate-500">
          Select your role and sign in to access your portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-7 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-9">
          {/* Role Selector Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
            {[
              { key: 'STUDENT', label: 'Student' },
              { key: 'DEPARTMENT_ADMIN', label: 'Dept Admin' },
              { key: 'MAIN_ADMIN', label: 'Main Admin' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setLoginType(tab.key)}
                className={`py-2 text-xs font-bold rounded-lg transition-all ${
                  loginType === tab.key
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {loginType === 'STUDENT' ? (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Roll Number *
                </label>
                <div className="relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Hash className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                    placeholder="23A91A6101"
                    className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 uppercase placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  {loginType === 'DEPARTMENT_ADMIN' ? 'Admin Login ID *' : 'Admin Email *'}
                </label>
                <div className="relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      loginType === 'DEPARTMENT_ADMIN'
                        ? 'cse.admin@university.edu'
                        : 'admin@university.edu'
                    }
                    className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}

            {(loginType === 'STUDENT' || loginType === 'DEPARTMENT_ADMIN') && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Department *
                </label>
                <div className="relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <select
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Password *
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition-all"
            >
              {loading ? (
                <span>Signing in...</span>
              ) : (
                <span className="inline-flex items-center">
                  Sign In <ArrowRight className="ml-2 w-4 h-4" />
                </span>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center mb-3">
              Quick Demo Fill
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setLoginType('MAIN_ADMIN');
                  setEmail('admin@university.edu');
                  setPassword('Admin@123');
                }}
                className="flex items-center justify-center p-2 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700"
              >
                <ShieldCheck className="w-3.5 h-3.5 mr-1 text-indigo-600" />
                Main Admin
              </button>

              <button
                type="button"
                onClick={() => {
                  setLoginType('DEPARTMENT_ADMIN');
                  setEmail('cse.admin@university.edu');
                  setDepartment('CSE');
                  setPassword('DeptAdmin@123');
                }}
                className="flex items-center justify-center p-2 bg-slate-50 hover:bg-violet-50 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700"
              >
                <ShieldCheck className="w-3.5 h-3.5 mr-1 text-violet-600" />
                CSE Admin
              </button>

              <button
                type="button"
                onClick={() => {
                  setLoginType('STUDENT');
                  setRollNumber('CS-2022-042');
                  setDepartment('CSE');
                  setPassword('Student@123');
                }}
                className="flex items-center justify-center p-2 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700"
              >
                <UserCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                Student
              </button>
            </div>
          </div>

          <div className="mt-6 text-center">
            <p className="text-xs text-slate-500">
              New student?{' '}
              <Link to="/register" className="font-bold text-indigo-600 hover:text-indigo-500">
                Register with Roll Number
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
