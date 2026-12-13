import { useMutation } from '@tanstack/react-query';
import { requestPasswordReset } from '@/features/auth/api/authApi';

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => requestPasswordReset(email),
  });
}
