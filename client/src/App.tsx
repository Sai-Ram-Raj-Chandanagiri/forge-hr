import React, { Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';

// Lazy-loaded pages
const DashboardPage = React.lazy(() => import('./pages/DashboardPage'));
const EmployeesPage = React.lazy(() => import('./pages/EmployeesPage'));
const EmployeeCreatePage = React.lazy(() => import('./pages/EmployeeCreatePage'));
const EmployeeDetailPage = React.lazy(() => import('./pages/EmployeeDetailPage'));
const DepartmentsPage = React.lazy(() => import('./pages/DepartmentsPage'));
const PositionsPage = React.lazy(() => import('./pages/PositionsPage'));
const ShiftsPage = React.lazy(() => import('./pages/ShiftsPage'));
const AttendancePage = React.lazy(() => import('./pages/AttendancePage'));
const LeavesPage = React.lazy(() => import('./pages/LeavesPage'));
const LeaveTypesPage = React.lazy(() => import('./pages/LeaveTypesPage'));
const OnboardingPage = React.lazy(() => import('./pages/OnboardingPage'));
const SkillsPage = React.lazy(() => import('./pages/SkillsPage'));
const ReportsPage = React.lazy(() => import('./pages/ReportsPage'));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage'));

// Layout
const AppLayout = React.lazy(() => import('./components/layout/AppLayout'));

function LoadingFallback() {
  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
      <CircularProgress />
    </Box>
  );
}

export default function App() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="employees/new" element={<EmployeeCreatePage />} />
          <Route path="employees/:id" element={<EmployeeDetailPage />} />
          <Route path="departments" element={<DepartmentsPage />} />
          <Route path="positions" element={<PositionsPage />} />
          <Route path="shifts" element={<ShiftsPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="leaves" element={<LeavesPage />} />
          <Route path="leave-types" element={<LeaveTypesPage />} />
          <Route path="onboarding" element={<OnboardingPage />} />
          <Route path="skills" element={<SkillsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
