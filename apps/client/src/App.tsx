import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/features/auth/components/RequireAuth';
import { RequireManager } from '@/features/auth/components/RequireManager';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import ForgotPasswordPage from '@/features/auth/pages/ForgotPasswordPage';
import LoginPage from '@/features/auth/pages/LoginPage';
import MicrosoftCallbackPage from '@/features/auth/pages/MicrosoftCallbackPage';
import ResetPasswordPage from '@/features/auth/pages/ResetPasswordPage';
import { EmployeeDashboardPage } from '@/features/dashboard/pages/EmployeeDashboardPage';
import { ManagerDashboardPage } from '@/features/dashboard/pages/ManagerDashboardPage';
import { ForbiddenPage } from '@/features/errors/pages/ForbiddenPage';
import { NotFoundPage } from '@/features/errors/pages/NotFoundPage';
import { TimePage } from '@/features/time/pages/TimePage';
import { TeamsPage } from '@/features/teams/pages/TeamsPage';
import { isManagerRole } from '@/features/users/lib/names';
import { UsersPage } from '@/features/users/pages/UsersPage';
import { AppShell } from '@/features/widgets/layout/AppShell';
import { PlaceholderPage } from '@/features/widgets/layout/PlaceholderPage';

function DashboardHome() {
  const { data: currentUser } = useCurrentUser();
  if (currentUser && !isManagerRole(currentUser.role)) {
    return <EmployeeDashboardPage />;
  }
  return <ManagerDashboardPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path='/' element={<LoginPage />} />
        <Route path='/auth/callback' element={<MicrosoftCallbackPage />} />
        <Route path='/forgot-password' element={<ForgotPasswordPage />} />
        <Route path='/reset-password' element={<ResetPasswordPage />} />
        <Route path='/403' element={<ForbiddenPage />} />
        <Route element={<RequireAuth />}>
          <Route path='/dashboard' element={<AppShell />}>
            <Route index element={<DashboardHome />} />
            <Route path='time' element={<TimePage />} />
            <Route element={<RequireManager />}>
              <Route path='users' element={<UsersPage />} />
              <Route path='teams' element={<TeamsPage />} />
              <Route
                path='reports'
                element={<PlaceholderPage title='Rapports & KPIs' />}
              />
            </Route>
            <Route
              path='profile'
              element={<PlaceholderPage title='Mon compte' />}
            />
          </Route>
        </Route>
        <Route path='*' element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
