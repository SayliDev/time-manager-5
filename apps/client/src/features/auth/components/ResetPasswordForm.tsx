import type { FormEvent } from 'react';
import { useState } from 'react';
import {
  Alert,
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
  buttonVariants,
} from '@heroui/react';
import { Link as RouterLink } from 'react-router-dom';
import { sileo } from 'sileo';
import { useResetPassword } from '@/features/auth/hooks/useResetPassword';
import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  validateNewPassword,
  validatePasswordConfirmation,
} from '@/features/auth/lib/passwordValidation';
import { ApiError } from '@/shared/api/client';
import { Brand } from '@/shared/branding/Brand';
import { ThemeToggle } from '@/theme/ThemeToggle';

type FieldErrors = {
  newPassword?: string;
  confirmPassword?: string;
};

interface ResetPasswordFormProps {
  token: string;
}

const INVALID_LINK_MESSAGE =
  'Ce lien est invalide ou a expiré. Demandez un nouveau lien à votre manager.';

export default function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const resetPassword = useResetPassword();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [linkError, setLinkError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setLinkError(null);

    const formData = new FormData(event.currentTarget);
    const newPassword = String(formData.get('newPassword') ?? '');
    const confirmPassword = String(formData.get('confirmPassword') ?? '');

    const nextFieldErrors: FieldErrors = {};
    const passwordError = validateNewPassword(newPassword);
    const confirmationError = validatePasswordConfirmation(
      newPassword,
      confirmPassword,
    );

    if (passwordError) {
      nextFieldErrors.newPassword = passwordError;
    }

    if (confirmationError) {
      nextFieldErrors.confirmPassword = confirmationError;
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    resetPassword.mutate(
      { token, newPassword },
      {
        onError: (error) => {
          if (error instanceof ApiError && error.status === 400) {
            setLinkError(INVALID_LINK_MESSAGE);
            return;
          }

          sileo.error({
            title: 'Impossible de définir le mot de passe',
            description:
              error instanceof ApiError
                ? error.detail
                : 'Impossible de contacter le serveur.',
          });
        },
      },
    );
  }

  return (
    <main className='relative flex flex-col px-6 py-8 sm:px-12'>
      <div className='flex items-center justify-between lg:justify-end'>
        <div className='lg:hidden'>
          <Brand />
        </div>
        <ThemeToggle />
      </div>

      <div className='mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10'>
        {!token ? (
          <>
            <h1 className='text-3xl font-semibold tracking-tight'>
              Lien invalide
            </h1>
            <p className='mt-2 text-sm text-muted'>
              Aucun jeton de réinitialisation n’a été trouvé dans ce lien.
            </p>

            <Alert className='mt-6' status='danger'>
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Lien incomplet</Alert.Title>
                <Alert.Description>
                  Ouvrez le lien reçu par email ou demandez un nouveau lien à
                  votre manager.
                </Alert.Description>
              </Alert.Content>
            </Alert>

            <RouterLink
              className={buttonVariants({
                className: 'mt-6',
                fullWidth: true,
                size: 'lg',
              })}
              to='/'
            >
              Retour à la connexion
            </RouterLink>
          </>
        ) : (
          <>
            <h1 className='text-3xl font-semibold tracking-tight'>
              Choisir un mot de passe
            </h1>
            <p className='mt-2 text-sm text-muted'>
              Définissez votre mot de passe pour activer votre compte et accéder
              à votre espace.
            </p>

            {linkError ? (
              <Alert className='mt-6' status='danger'>
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Lien invalide ou expiré</Alert.Title>
                  <Alert.Description>{linkError}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            <Form
              className='mt-6 flex flex-col gap-4'
              onSubmit={handleSubmit}
              validationBehavior='aria'
            >
              <TextField
                isInvalid={Boolean(fieldErrors.newPassword)}
                isRequired
                name='newPassword'
                type='password'
              >
                <Label className='after:content-none'>
                  Nouveau mot de passe
                </Label>
                <Input
                  autoComplete='new-password'
                  name='newPassword'
                  placeholder='Votre nouveau mot de passe'
                  onChange={() =>
                    setFieldErrors((errors) => ({
                      ...errors,
                      newPassword: undefined,
                    }))
                  }
                />
                <Description>
                  {MIN_PASSWORD_LENGTH} caractères minimum, au moins une lettre
                  et un chiffre ({MAX_PASSWORD_BYTES} octets maximum).
                </Description>
                <FieldError>{fieldErrors.newPassword}</FieldError>
              </TextField>

              <TextField
                isInvalid={Boolean(fieldErrors.confirmPassword)}
                isRequired
                name='confirmPassword'
                type='password'
              >
                <Label className='after:content-none'>
                  Confirmer le mot de passe
                </Label>
                <Input
                  autoComplete='new-password'
                  name='confirmPassword'
                  placeholder='Confirmez votre mot de passe'
                  onChange={() =>
                    setFieldErrors((errors) => ({
                      ...errors,
                      confirmPassword: undefined,
                    }))
                  }
                />
                <FieldError>{fieldErrors.confirmPassword}</FieldError>
              </TextField>

              <Button
                className='mt-2 w-full'
                isDisabled={resetPassword.isPending}
                isPending={resetPassword.isPending}
                size='lg'
                type='submit'
              >
                Définir le mot de passe
              </Button>
            </Form>

            <p className='mt-8 text-center text-xs text-muted'>
              <RouterLink
                className='font-medium text-accent underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus'
                to='/'
              >
                Retour à la connexion
              </RouterLink>
            </p>
          </>
        )}
      </div>

      <p className='text-center text-xs text-muted'>© 2026 Time Manager</p>
    </main>
  );
}
