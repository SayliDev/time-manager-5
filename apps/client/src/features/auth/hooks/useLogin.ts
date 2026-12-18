import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authQueryKeys, login, PasswordExpiredError } from '@/features/auth/api/authApi';
import { tokenStorage } from '@/features/auth/api/tokenStorage';
import type { LoginCredentials } from '@/features/auth/types';

const RESET_TOKEN_KEY = 'tm-reset-token';
const EXPIRED_PASSWORD_KEY = 'tm-password-expired';

export function useLogin() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (credentials: LoginCredentials) => login(credentials),
    onSuccess: async (data) => {
      tokenStorage.set(data.access_token);
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.session });
      navigate('/dashboard');
    },
    onError: (error) => {
      if (!(error instanceof PasswordExpiredError)) return;
      sessionStorage.setItem(RESET_TOKEN_KEY, error.resetToken);
      sessionStorage.setItem(EXPIRED_PASSWORD_KEY, '1');
      navigate('/reset-password', { replace: true });
    },
  });
}
