import React, { useEffect } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  RouteObject,
  useBlocker,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { WorkbenchProvider, useWorkbench } from './context/WorkbenchContext';
import ProtectedRoutes from './components/layout/ProtectedRoutes';
import { WorkbenchShell } from './components/workbench/WorkbenchShell';

import { Login } from './pages/Login';
import { AccessDenied } from './pages/AccessDenied';
import { NotFound } from './pages/NotFound';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import { StaffDashboard } from './pages/StaffDashboard';
import { StudentsPage } from './pages/staff/StudentsPage';
import { BatchesPage } from './pages/staff/BatchesPage';
import { CentersPage } from './pages/staff/CentersPage';
import { FacultyPage } from './pages/staff/FacultyPage';
import { QuestionBankPage } from './pages/staff/QuestionBankPage';
import { ExaminationsPage } from './pages/staff/ExaminationsPage';
import { NoticesPage } from './pages/staff/NoticesPage';
import CandidatePortal from './pages/student/CandidatePortal';
import { StudentResultsPage } from './pages/student/StudentResultsPage';
import { ExamLobbyPage } from './pages/student/ExamLobbyPage';
import { ExamCBTPage } from './pages/student/ExamCBTPage';
import { ExamFinishPage } from './pages/student/ExamFinishPage';
import { ExamResultReportPage } from './pages/student/ExamResultReportPage';
import { BatchAnalyticsPage } from './pages/staff/BatchAnalyticsPage';
import { LiveMonitorPage } from './pages/staff/LiveMonitorPage';

const RoleHomeRedirect: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  if (user.role === 'SUPERADMIN' || user.role === 'ORG_ADMIN') {
    return <Navigate to="/admin-portal" replace />;
  }
  if (user.role === 'FACULTY') {
    return <Navigate to="/teacher" replace />;
  }
  return <Navigate to="/student" replace />;
};

const WorkbenchRouteBridge: React.FC = () => {
  const { isDirty, setDirty } = useWorkbench();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state === 'blocked') {
      const ok = window.confirm('You have unsaved changes. Leave this page anyway?');
      if (ok) {
        setDirty(false);
        blocker.proceed();
      } else {
        blocker.reset();
      }
    }
  }, [blocker, setDirty]);

  return <WorkbenchShell />;
};

export const appRoutes: RouteObject[] = [
  { path: '/', element: <RoleHomeRedirect /> },
  { path: '/login', element: <Login /> },
  { path: '/403', element: <AccessDenied /> },
  { path: '/404', element: <NotFound /> },

  // Live CBT Exam Room (Standalone distraction-free 2-pane, bypasses WorkbenchShell)
  {
    element: <ProtectedRoutes allowedRoles={['STUDENT']} />,
    children: [
      { path: '/student/exam/:id/test', element: <ExamCBTPage /> },
      { path: '/online-exams/:id/test', element: <ExamCBTPage /> },
    ],
  },

  // Student Workbench Routes
  {
    element: <ProtectedRoutes allowedRoles={['STUDENT']} />,
    children: [
      {
        element: <WorkbenchRouteBridge />,
        children: [
          { path: '/student', element: <CandidatePortal /> },
          { path: '/student/results', element: <StudentResultsPage /> },
          { path: '/student/exam/:id/lobby', element: <ExamLobbyPage /> },
          { path: '/online-exams/:id', element: <ExamLobbyPage /> },
          { path: '/student/exam/:id/finish', element: <ExamFinishPage /> },
          { path: '/student/attempts/:id/report', element: <ExamResultReportPage /> },
        ],
      },
    ],
  },

  // Teacher Workbench Routes
  {
    element: <ProtectedRoutes allowedRoles={['FACULTY']} />,
    children: [
      {
        element: <WorkbenchRouteBridge />,
        children: [
          { path: '/teacher', element: <TeacherDashboard /> },
          { path: '/teacher/question-bank', element: <QuestionBankPage /> },
          { path: '/teacher/exams/:id/live', element: <LiveMonitorPage /> },
        ],
      },
    ],
  },

  // Admin Workbench Routes
  {
    element: <ProtectedRoutes allowedRoles={['SUPERADMIN', 'ORG_ADMIN']} />,
    children: [
      {
        element: <WorkbenchRouteBridge />,
        children: [
          { path: '/admin-portal', element: <AdminDashboard /> },
          { path: '/admin-portal/exams', element: <ExaminationsPage /> },
          { path: '/admin-portal/question-bank', element: <QuestionBankPage /> },
          { path: '/admin-portal/students', element: <StudentsPage /> },
          { path: '/admin-portal/batches', element: <BatchesPage /> },
          { path: '/admin-portal/centers', element: <CentersPage /> },
          { path: '/admin-portal/faculty', element: <FacultyPage /> },
          { path: '/admin-portal/notices', element: <NoticesPage /> },
          { path: '/admin-portal/settings', element: <StaffDashboard /> },
          { path: '/admin-portal/exams/:id/analytics', element: <BatchAnalyticsPage /> },
          { path: '/admin-portal/exams/:id/live', element: <LiveMonitorPage /> },
          { path: '/admin-portal/attempts/:id/report', element: <ExamResultReportPage /> },
        ],
      },
    ],
  },

  // Legacy /staff redirects
  { path: '/staff', element: <Navigate to="/admin-portal" replace /> },
  { path: '/staff/exams', element: <Navigate to="/admin-portal/exams" replace /> },
  { path: '/staff/question-bank', element: <Navigate to="/admin-portal/question-bank" replace /> },
  { path: '/staff/students', element: <Navigate to="/admin-portal/students" replace /> },
  { path: '/staff/batches', element: <Navigate to="/admin-portal/batches" replace /> },
  { path: '/staff/centers', element: <Navigate to="/admin-portal/centers" replace /> },
  { path: '/staff/faculty', element: <Navigate to="/admin-portal/faculty" replace /> },
  { path: '/staff/notices', element: <Navigate to="/admin-portal/notices" replace /> },
  { path: '/staff/settings', element: <Navigate to="/admin-portal/settings" replace /> },

  { path: '*', element: <NotFound /> },
];

const router = createBrowserRouter(appRoutes);

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <WorkbenchProvider>
          <RouterProvider router={router} />
        </WorkbenchProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
