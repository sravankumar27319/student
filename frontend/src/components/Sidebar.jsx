import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  GraduationCap,
  LayoutDashboard,
  Briefcase,
  Users,
  FileCheck2,
  LogOut,
  Building2,
  UserCog,
  ClipboardList,
  CalendarClock,
  Menu,
  X,
} from 'lucide-react';

const Sidebar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/login');
  };

  const navItemClasses = ({ isActive }) =>
    `flex items-center px-4 py-3 text-sm font-semibold rounded-xl transition-all duration-150 ${
      isActive
        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <>
      {/* Mobile Top Bar (< lg) */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-white border-b border-slate-200 z-30 px-4 flex items-center justify-between shadow-sm">
        <Link to="/admin/dashboard" className="flex items-center space-x-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white flex-shrink-0">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-slate-900 text-sm leading-none block truncate">
              PlacementTracker
            </span>
            <span className="text-[10px] uppercase font-extrabold text-indigo-600 tracking-wider block">
              Main Admin
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`w-64 bg-white border-r border-slate-200 min-h-screen flex flex-col justify-between fixed left-0 top-0 bottom-0 z-50 lg:z-30 overflow-y-auto transition-transform duration-200 ease-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="h-16 flex items-center justify-between px-5 border-b border-slate-100">
            <Link
              to="/admin/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center space-x-2.5 min-w-0"
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-slate-900 text-base leading-none block truncate">
                  PlacementTracker
                </span>
                <span className="text-[10px] uppercase font-extrabold text-indigo-600 tracking-wider">
                  Main Admin
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-4 space-y-1.5" onClick={() => setMobileOpen(false)}>
          <p className="px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            College Oversight
          </p>

          <NavLink to="/admin/dashboard" end className={navItemClasses}>
            <LayoutDashboard className="w-4 h-4 mr-3" />
            Overview
          </NavLink>

          <NavLink to="/admin/departments" className={navItemClasses}>
            <Building2 className="w-4 h-4 mr-3" />
            Departments
          </NavLink>

          <NavLink to="/admin/department-admins" className={navItemClasses}>
            <UserCog className="w-4 h-4 mr-3" />
            Department Admins
          </NavLink>

          <NavLink to="/admin/students" className={navItemClasses}>
            <Users className="w-4 h-4 mr-3" />
            All Students
          </NavLink>

          <NavLink to="/admin/roster" className={navItemClasses}>
            <ClipboardList className="w-4 h-4 mr-3" />
            Student Roster
          </NavLink>

          <NavLink to="/admin/jobs" className={navItemClasses}>
            <Briefcase className="w-4 h-4 mr-3" />
            Manage Jobs
          </NavLink>

          <NavLink to="/admin/applications" className={navItemClasses}>
            <FileCheck2 className="w-4 h-4 mr-3" />
            Applications
          </NavLink>

          <NavLink to="/admin/interviews" className={navItemClasses}>
            <CalendarClock className="w-4 h-4 mr-3" />
            Interviews
          </NavLink>
        </nav>
      </div>

      <div className="p-4 border-t border-slate-100">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 mb-3 flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm">
            {user?.name ? user.name.charAt(0) : 'M'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-slate-800 truncate">{user?.name || 'Main Admin'}</p>
            <p className="text-[10px] text-slate-500 truncate">{user?.email || 'admin@university.edu'}</p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          type="button"
          className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
      </aside>
    </>
  );
};

export default Sidebar;
