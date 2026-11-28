import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  Briefcase,
  CalendarClock,
  LogOut,
  Building2,
} from 'lucide-react';

const DeptSidebar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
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
    <aside className="w-64 bg-white border-r border-slate-200 min-h-screen flex flex-col justify-between fixed left-0 top-0 bottom-0 z-30">
      <div>
        <div className="h-16 flex items-center px-6 border-b border-slate-100">
          <Link to="/department/dashboard" className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 text-base leading-none block">
                PlacementTracker
              </span>
              <span className="text-[10px] uppercase font-extrabold text-violet-600 tracking-wider">
                Department Admin
              </span>
            </div>
          </Link>
        </div>

        <div className="px-4 pt-4">
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2.5 flex items-center space-x-2">
            <Building2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                Assigned Department
              </p>
              <p className="text-xs font-bold text-slate-900 truncate">
                {user?.department || 'Unassigned'}
              </p>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-1.5">
          <p className="px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
            Department Menu
          </p>

          <NavLink to="/department/dashboard" end className={navItemClasses}>
            <LayoutDashboard className="w-4 h-4 mr-3" />
            Overview
          </NavLink>

          <NavLink to="/department/students" className={navItemClasses}>
            <Users className="w-4 h-4 mr-3" />
            Dept Students
          </NavLink>

          <NavLink to="/department/drives" className={navItemClasses}>
            <Briefcase className="w-4 h-4 mr-3" />
            Eligible Drives
          </NavLink>

          <NavLink to="/department/interviews" className={navItemClasses}>
            <CalendarClock className="w-4 h-4 mr-3" />
            Interviews
          </NavLink>
        </nav>
      </div>

      <div className="p-4 border-t border-slate-100">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 mb-3 flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-violet-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm">
            {user?.name ? user.name.charAt(0) : 'D'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-slate-800 truncate">{user?.name || 'Dept Coordinator'}</p>
            <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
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
  );
};

export default DeptSidebar;
