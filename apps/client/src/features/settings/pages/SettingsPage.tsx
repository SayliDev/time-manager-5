import { Card, Slider } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import {
  fetchRenewalMonths,
  passwordRenewalDays,
  renewalKey,
} from '@/features/settings/passwordRenewal';
import { appPath } from '@/features/widgets/layout/nav';
import { request } from '@/shared/api/client';
import { PageHeader } from '@/shared/ui/PageHeader';

const MIN_MONTHS = 1;
const MAX_MONTHS = 60;

function sliderMonths(value: number | number[]): number {
  const next = Array.isArray(value) ? value[0] : value;
  return Math.min(MAX_MONTHS, Math.max(MIN_MONTHS, Math.round(next)));
}

async function saveRenewalMonths(months: number): Promise<number> {
  const body = await request<{ months: number }>('/api/settings/password-renewal', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ months }),
  });
  return body.months;
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: currentUser } = useCurrentUser();
  const renewal = useQuery({
    queryKey: renewalKey,
    queryFn: fetchRenewalMonths,
    enabled: currentUser?.role === 'admin',
  });
  const save = useMutation({
    mutationFn: saveRenewalMonths,
    onSuccess: (months) => {
      queryClient.setQueryData(renewalKey, months);
      setDraft(null);
      setError(null);
    },
    onError: () => {
      setError('Le délai n’a pas pu être enregistré.');
    },
  });
  const [draft, setDraft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const months = draft ?? renewal.data ?? MIN_MONTHS;
  const periodDays = passwordRenewalDays(new Date().toISOString(), months);

  if (currentUser?.role !== 'admin') {
    return <Navigate replace to='/dashboard' />;
  }

  const commit = (value: number | number[]) => {
    const next = sliderMonths(value);
    if (next === renewal.data) {
      setDraft(null);
      return;
    }
    save.mutate(next);
  };

  return (
    <>
      <PageHeader
        description='Réglages réservés à l’administration.'
        title='Paramètres'
      />
      <Card>
        <Card.Content className='p-0'>
          <ul>
            <li className='flex items-center gap-4 px-5 py-4'>
              <Link
                className='shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus'
                to={appPath('/profile')}
              >
                <span className='font-medium'>
                  Renouvellement des mots de passe
                </span>
              </Link>
              <div className='ml-auto flex shrink-0 items-center gap-4'>
              <Slider
                aria-label='Durée avant renouvellement'
                className='w-36'
                isDisabled={renewal.data === undefined || save.isPending}
                maxValue={MAX_MONTHS}
                minValue={MIN_MONTHS}
                step={1}
                value={months}
                onChange={(value) => {
                  setDraft(sliderMonths(value));
                  setError(null);
                }}
                onChangeEnd={commit}
              >
                <Slider.Track>
                  <Slider.Fill />
                  <Slider.Thumb />
                </Slider.Track>
              </Slider>
              <span className='text-right text-sm font-medium tabular-nums'>
                {months === 1 ? '1 mois' : `${months} mois`}
                {periodDays === null ? null : (
                  <span className='font-normal text-muted'>
                    {' '}
                    · {periodDays === 1 ? '1 jour' : `${periodDays} jours`}
                  </span>
                )}
              </span>
              </div>
            </li>
          </ul>
          {error ? (
            <p className='px-5 pb-4 text-sm text-danger' role='alert'>
              {error}
            </p>
          ) : null}
        </Card.Content>
      </Card>
    </>
  );
}
