import { Compass } from '@gravity-ui/icons';
import { tokenStorage } from '@/features/auth/api/tokenStorage';
import { useSession } from '@/features/auth/hooks/useSession';
import { ErrorLayout } from '@/features/errors/components/ErrorLayout';

export function NotFoundPage() {
  const token = tokenStorage.get();
  const session = useSession();
  const isAuthenticated = Boolean(token) && !session.isError;

  return (
    <ErrorLayout
      actionLabel={
        isAuthenticated ? 'Retour au tableau de bord' : 'Retour à la connexion'
      }
      actionTo={isAuthenticated ? '/dashboard' : '/'}
      code='404'
      description='La page que vous recherchez n’existe pas ou a été déplacée.'
      icon={Compass}
      title='Page introuvable'
      tone='accent'
    />
  );
}
