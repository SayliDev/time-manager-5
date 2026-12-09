import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { tokenStorage } from '@/features/auth/api/tokenStorage';
import { useSession } from '@/features/auth/hooks/useSession';
import { request, ApiError } from '@/shared/api/client';
import { AppLoader } from '@/shared/ui/AppLoader';

const RESET_TOKEN_KEY = 'tm-reset-token';
const EXPIRED_PASSWORD_KEY = 'tm-password-expired';
const EXPIRED_PASSWORD = 'Mot de passe expiré';

function isExpiredPassword(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    error.detail === EXPIRED_PASSWORD
  );
}

export function RequireAuth() {
  const token = tokenStorage.get();
  const session = useSession();
  const expired = isExpiredPassword(session.error);

  useEffect(() => {
    if (!session.isError) return;
    if (expired && token) {
      let cancelled = false;
      request<{ reset_token: string }>('/api/auth/expired-password', {
        method: 'POST',
      })
        .then((body) => {
          if (cancelled) return;
          sessionStorage.setItem(RESET_TOKEN_KEY, body.reset_token);
          sessionStorage.setItem(EXPIRED_PASSWORD_KEY, '1');
          tokenStorage.clear();
          window.location.replace('/reset-password');
        })
        .catch(() => {
          if (cancelled) return;
          tokenStorage.clear();
          window.location.replace('/');
        });
      return () => {
        cancelled = true;
      };
    }
    tokenStorage.clear();
  }, [session.isError, expired, token]);

  if (expired) {
    return <AppLoader />;
  }

  if (!token || session.isError) {
    return <Navigate replace to='/' />;
  }

  if (session.isPending) {
    return <AppLoader />;
  }

  return <Outlet />;
}
