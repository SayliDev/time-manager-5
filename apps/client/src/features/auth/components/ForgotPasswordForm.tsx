import type { FormEvent } from 'react';
import { useState } from 'react';
import {
  Alert,
  Button,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
  buttonVariants,
} from '@heroui/react';
import { Link as RouterLink } from 'react-router-dom';
import { sileo } from 'sileo';
import { useForgotPassword } from '@/features/auth/hooks/useForgotPassword';
import { ApiError } from '@/shared/api/client';
import { Brand } from '@/shared/branding/Brand';
import { ThemeToggle } from '@/theme/ThemeToggle';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordForm() {
  const forgotPassword = useForgotPassword();
  const [emailError, setEmailError] = useState<string | undefined>(undefined);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError(undefined);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim();

    if (!email) {
      setEmailError('Veuillez renseigner votre adresse email.');
      return;
    }

    if (!EMAIL_PATTERN.test(email)) {
      setEmailError('Veuillez renseigner une adresse email valide.');
      return;
    }

    forgotPassword.mutate(email, {
      onError: (error) => {
        sileo.error({
          title: 'Envoi impossible',
          description:
            error instanceof ApiError
              ? error.detail
              : 'Impossible de contacter le serveur.',
        });
      },
    });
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
        <h1 className='text-3xl font-semibold tracking-tight'>
          Mot de passe oublié
        </h1>

        {forgotPassword.data ? (
          <>
            <Alert className='mt-6' status='success'>
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Demande enregistrée</Alert.Title>
                <Alert.Description>
                  {forgotPassword.data.message}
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
            <p className='mt-2 text-sm text-muted'>
              Saisissez votre adresse email professionnelle pour recevoir un lien
              de réinitialisation.
            </p>

            <Form
              className='mt-6 flex flex-col gap-4'
              onSubmit={handleSubmit}
              validationBehavior='aria'
            >
              <TextField
                isInvalid={Boolean(emailError)}
                isRequired
                name='email'
                type='email'
              >
                <Label className='after:content-none'>
                  Email professionnel
                </Label>
                <Input
                  autoComplete='email'
                  name='email'
                  placeholder='prenom.nom@trinitymarket.com'
                  onChange={() => setEmailError(undefined)}
                />
                <FieldError>{emailError}</FieldError>
              </TextField>

              <Button
                className='mt-2 w-full'
                isDisabled={forgotPassword.isPending}
                isPending={forgotPassword.isPending}
                size='lg'
                type='submit'
              >
                Envoyer le lien de réinitialisation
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
