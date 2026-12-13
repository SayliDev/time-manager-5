import { ShieldExclamation } from '@gravity-ui/icons';
import { ErrorLayout } from '@/features/errors/components/ErrorLayout';

export function ForbiddenPage() {
  return (
    <ErrorLayout
      actionLabel='Retour au tableau de bord'
      actionTo='/dashboard'
      code='403'
      description='Vous n’avez pas les droits nécessaires pour accéder à cette page.'
      icon={ShieldExclamation}
      title='Accès refusé'
      tone='danger'
    />
  );
}
