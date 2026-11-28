import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  GraduationCap,
  LayoutDashboard,
  Briefcase,
  FileCheck,
  User,
  LogOut,
  ShieldAlert,
  CalendarClock,
  Bell,
  CheckCheck,
  Menu,
  X,
} from 'lucide-react';

const Navbar = () => {
  const { user, logout, isAdmin, isMainAdmin, isDepartmentAdmin, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  const fetchNotifications = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.get('/notifications');
      if (res.data.success) {
        setNotifications(res.data.data || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch {
      // silent fail for polling
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, [isAuthenticated]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpenNotification = async (n) => {
    if (!n.isRead) {
      try {
        await api.put(`/notifications/${n.id}/read`);
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    setNotifOpen(false);
    if (n.link) navigate(n.link);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const homePath = isMainAdmin
    ? '/admin/dashboard'
    : isDepartmentAdmin
    ? '/department/dashboard'
    : '/dashboard';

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

  const mobileNavLinkClasses = ({ isActive }) =>
    `flex items-center px-3.5 py-2.5 text-sm font-semibold rounded-xl transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2">
          {/* Brand Logo */}
          <div className="flex items-center space-x-2 min-w-0">
            <Link to={homePath} className="flex items-center space-x-2 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-slate-900 text-sm sm:text-base leading-tight tracking-tight truncate">
                  PlacementTracker
                </span>
                <span className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider truncate">
                  {isMainAdmin ? 'Main Admin' : isDepartmentAdmin ? 'Dept Admin' : 'Student Portal'}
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
                <NavLink to="/interviews" className={navLinkClasses}>
                  <CalendarClock className="w-4 h-4 mr-1.5" />
                  Interviews
                </NavLink>
                <NavLink to="/profile" className={navLinkClasses}>
                  <User className="w-4 h-4 mr-1.5" />
                  Profile
                </NavLink>
              </>
            ) : (
              <NavLink to={homePath} className={navLinkClasses}>
                <ShieldAlert className="w-4 h-4 mr-1.5 text-indigo-600" />
                {isMainAdmin ? 'Main Admin Dashboard' : 'Department Dashboard'}
              </NavLink>
            )}
          </nav>

          {/* User Profile / Notifications / Mobile Menu / Logout */}
          <div className="flex items-center space-x-1.5 sm:space-x-3 flex-shrink-0">
            {/* Notification Bell */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) fetchNotifications();
                }}
                className="relative p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center"
                      >
                        <CheckCheck className="w-3.5 h-3.5 mr-1" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-8">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotification(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.isRead ? 'bg-indigo-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-xs ${!n.isRead ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-700'}`}>
                              {n.title}
                            </p>
                            {!n.isRead && <span className="w-2 h-2 rounded-full bg-indigo-600 mt-1 flex-shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {!isAdmin ? (
              <Link
                to="/profile"
                title="Open Profile"
                className="flex items-center space-x-2.5 rounded-xl px-1.5 py-1 hover:bg-slate-100 transition-colors"
              >
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-xs font-bold text-slate-800 leading-tight">
                    {user?.name || 'User'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {user?.department || 'Student'}
                  </span>
                </div>
                <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase border border-indigo-200">
                  {user?.name ? user.name.charAt(0) : 'U'}
                </div>
              </Link>
            ) : (
              <div className="flex items-center space-x-2.5">
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-xs font-bold text-slate-800 leading-tight">
                    {user?.name || 'User'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {user?.department || 'Placement Cell'}
                  </span>
                </div>
                <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase border border-indigo-200">
                  {user?.name ? user.name.charAt(0) : 'U'}
                </div>
              </div>
            )}

            <button
              onClick={handleLogout}
              title="Logout"
              className="hidden md:inline-flex p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((o) => !o);
                setNotifOpen(false);
              }}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer (< md) */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 shadow-lg">
          {!isAdmin ? (
            <>
              <NavLink to="/dashboard" onClick={() => setMobileMenuOpen(false)} className={mobileNavLinkClasses}>
                <LayoutDashboard className="w-4 h-4 mr-2.5" />
                Dashboard
              </NavLink>
              <NavLink to="/jobs" onClick={() => setMobileMenuOpen(false)} className={mobileNavLinkClasses}>
                <Briefcase className="w-4 h-4 mr-2.5" />
                Jobs
              </NavLink>
              <NavLink to="/applications" onClick={() => setMobileMenuOpen(false)} className={mobileNavLinkClasses}>
                <FileCheck className="w-4 h-4 mr-2.5" />
                Applications
              </NavLink>
              <NavLink to="/interviews" onClick={() => setMobileMenuOpen(false)} className={mobileNavLinkClasses}>
                <CalendarClock className="w-4 h-4 mr-2.5" />
                Interviews
              </NavLink>
              <NavLink to="/profile" onClick={() => setMobileMenuOpen(false)} className={mobileNavLinkClasses}>
                <User className="w-4 h-4 mr-2.5" />
                Profile
              </NavLink>
            </>
          ) : (
            <NavLink to={homePath} onClick={() => setMobileMenuOpen(false)} className={mobileNavLinkClasses}>
              <ShieldAlert className="w-4 h-4 mr-2.5 text-indigo-600" />
              {isMainAdmin ? 'Main Admin Dashboard' : 'Department Dashboard'}
            </NavLink>
          )}

          <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between px-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 truncate">{user?.name || 'User'}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {user?.department || (isAdmin ? 'Placement Cell' : 'Student')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleLogout();
              }}
              className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
