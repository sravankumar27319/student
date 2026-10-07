import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  GraduationCap,
  LayoutDashboard,
  Briefcase,
  FileCheck,
  User,
  LogOut,
  ShieldAlert,
} from 'lucide-react';

const Navbar = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClasses = ({ isActive }) =>
    `inline-flex items-center px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <div className="flex items-center space-x-3">
            <Link to={isAdmin ? '/admin' : '/dashboard'} className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-slate-900 text-base leading-tight tracking-tight">
                  PlacementTracker
                </span>
                <span className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">
                  {isAdmin ? 'Admin Portal' : 'Student Portal'}
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links (Student or quick switch) */}
          <nav className="hidden md:flex items-center space-x-1">
            {!isAdmin ? (
              <>
                <NavLink to="/dashboard" className={navLinkClasses}>
                  <LayoutDashboard className="w-4 h-4 mr-1.5" />
                  Dashboard
                </NavLink>
                <NavLink to="/jobs" className={navLinkClasses}>
                  <Briefcase className="w-4 h-4 mr-1.5" />
                  Jobs
                </NavLink>
                <NavLink to="/applications" className={navLinkClasses}>
                  <FileCheck className="w-4 h-4 mr-1.5" />
                  Applications
                </NavLink>
                <NavLink to="/profile" className={navLinkClasses}>
                  <User className="w-4 h-4 mr-1.5" />
                  Profile
                </NavLink>
              </>
            ) : (
              <NavLink to="/admin" className={navLinkClasses}>
                <ShieldAlert className="w-4 h-4 mr-1.5 text-indigo-600" />
                Admin Dashboard
              </NavLink>
            )}
          </nav>

          {/* User Profile / Logout */}
          <div className="flex items-center space-x-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-slate-800 leading-tight">
                {user?.name || 'User'}
              </span>
              <span className="text-[11px] text-slate-500">
                {user?.department || (isAdmin ? 'Placement Cell' : 'Student')}
              </span>
            </div>

            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase border border-indigo-200">
              {user?.name ? user.name.charAt(0) : 'U'}
            </div>

            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
