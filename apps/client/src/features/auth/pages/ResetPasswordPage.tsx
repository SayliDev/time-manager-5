import { useSearchParams } from 'react-router-dom';
import LoginHero from '@/features/auth/components/LoginHero';
import ResetPasswordForm from '@/features/auth/components/ResetPasswordForm';

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  return (
    <div className='grid min-h-svh bg-background lg:grid-cols-[1.05fr_1fr]'>
      <LoginHero />
      <ResetPasswordForm key={token} token={token} />
    </div>
  );
}

export default ResetPasswordPage;
