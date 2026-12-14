import ForgotPasswordForm from '@/features/auth/components/ForgotPasswordForm';
import LoginHero from '@/features/auth/components/LoginHero';

function ForgotPasswordPage() {
  return (
    <div className='grid min-h-svh bg-background lg:grid-cols-[1.05fr_1fr]'>
      <LoginHero />
      <ForgotPasswordForm />
    </div>
  );
}

export default ForgotPasswordPage;
