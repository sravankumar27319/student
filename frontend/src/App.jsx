import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuth } from './context/AuthContext';

// Protected Route Guard
import ProtectedRoute from './routes/ProtectedRoute';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import StudentDashboard from './pages/StudentDashboard';
import Profile from './pages/Profile';
import Jobs from './pages/Jobs';
import JobDetails from './pages/JobDetails';
import Applications from './pages/Applications';
import AdminDashboard from './pages/AdminDashboard';
import AdminDepartments from './pages/AdminDepartments';
import AdminDepartmentAdmins from './pages/AdminDepartmentAdmins';
import AdminRoster from './pages/AdminRoster';
import ManageJobs from './pages/ManageJobs';
import Students from './pages/Students';
import AdminApplications from './pages/AdminApplications';
import DepartmentDashboard from './pages/DepartmentDashboard';
import DepartmentStudents from './pages/DepartmentStudents';
import DepartmentDrives from './pages/DepartmentDrives';
import AdminInterviews from './pages/AdminInterviews';
import StudentInterviews from './pages/StudentInterviews';
import StudentInterviewDetail from './pages/StudentInterviewDetail';

const RootRedirect = () => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role === 'MAIN_ADMIN') return <Navigate to="/admin/dashboard" replace />;
  if (user?.role === 'DEPARTMENT_ADMIN') return <Navigate to="/department/dashboard" replace />;
  return <Navigate to="/dashboard" replace />;
};

function App() {
  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#0f172a',
            color: '#f8fafc',
            borderRadius: '12px',
            fontSize: '13px',
            fontWeight: '600',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
          },
          success: {
            iconTheme: {
              primary: '#22c55e',
              secondary: '#ffffff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#ffffff',
            },
          },
        }}
      />

      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Student Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/jobs"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <Jobs />
            </ProtectedRoute>
          }
        />
        <Route
          path="/jobs/:id"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <JobDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/applications"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <Applications />
            </ProtectedRoute>
          }
        />
        <Route
          path="/interviews"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <StudentInterviews />
            </ProtectedRoute>
          }
        />
        <Route
          path="/interviews/:roundId"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <StudentInterviewDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={['STUDENT']}>
              <Profile />
            </ProtectedRoute>
          }
        />

        {/* Main Admin Routes */}
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/departments"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <AdminDepartments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/department-admins"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <AdminDepartmentAdmins />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/jobs"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <ManageJobs />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/applications"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <AdminApplications />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/students"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <Students />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/roster"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <AdminRoster />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/interviews"
          element={
            <ProtectedRoute allowedRoles={['MAIN_ADMIN']}>
              <AdminInterviews />
            </ProtectedRoute>
          }
        />

        {/* Department Admin Routes */}
        <Route path="/department" element={<Navigate to="/department/dashboard" replace />} />
        <Route
          path="/department/dashboard"
          element={
            <ProtectedRoute allowedRoles={['DEPARTMENT_ADMIN']}>
              <DepartmentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/department/students"
          element={
            <ProtectedRoute allowedRoles={['DEPARTMENT_ADMIN']}>
              <DepartmentStudents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/department/drives"
          element={
            <ProtectedRoute allowedRoles={['DEPARTMENT_ADMIN']}>
              <DepartmentDrives />
            </ProtectedRoute>
          }
        />
        <Route
          path="/department/interviews"
          element={
            <ProtectedRoute allowedRoles={['DEPARTMENT_ADMIN']}>
              <AdminInterviews />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;
