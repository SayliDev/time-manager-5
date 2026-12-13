import { Navigate, Outlet } from 'react-router-dom';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { isManagerRole } from '@/features/users/lib/names';

export function RequireManager() {
  const { data: currentUser } = useCurrentUser();

  if (!currentUser || !isManagerRole(currentUser.role)) {
    return <Navigate replace to='/403' />;
  }

  return <Outlet />;
}
