import { sileo } from 'sileo';
import { useDeactivateUser } from '@/features/users/hooks/useUserMutations';
import { fullName } from '@/features/users/lib/names';
import type { User } from '@/features/users/types';
import { ApiError } from '@/shared/api/client';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

interface DeleteUserDialogProps {
  user: User | null;
  onClose: () => void;
}

export function DeleteUserDialog({ user, onClose }: DeleteUserDialogProps) {
  const deactivate = useDeactivateUser();
  const name = user ? fullName(user) : '';

  return (
    <ConfirmDialog
      confirmLabel='Supprimer'
      description={
        <>
          Vous allez supprimer <strong>{name}</strong>. Son compte et ses accès
          seront désactivés.
        </>
      }
      isOpen={user !== null}
      isPending={deactivate.isPending}
      title='Supprimer cet employé ?'
      onConfirm={async () => {
        if (!user) return;
        try {
          await deactivate.mutateAsync(user.id);
          sileo.success({
            title: 'Employé supprimé',
            description: `${name} a été retiré.`,
          });
          onClose();
        } catch (error) {
          sileo.error({
            title: 'Suppression impossible',
            description:
              error instanceof ApiError
                ? error.detail
                : 'Une erreur est survenue.',
          });
        }
      }}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}
