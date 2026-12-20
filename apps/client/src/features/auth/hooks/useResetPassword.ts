import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { sileo } from 'sileo';
import { authQueryKeys, resetPassword } from '@/features/auth/api/authApi';
import { tokenStorage } from '@/features/auth/api/tokenStorage';
import type { ResetPasswordInput } from '@/features/auth/types';

export function useResetPassword() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ token, newPassword }: ResetPasswordInput) =>
      resetPassword(token, newPassword),
    onSuccess: async (data) => {
      tokenStorage.set(data.accessToken);
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.session });
      sileo.success({
        title: 'Mot de passe enregistré',
        description: data.message,
      });
      navigate('/dashboard', { replace: true });
    },
  });
}
