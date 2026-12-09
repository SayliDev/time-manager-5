import type { ReactNode } from 'react';
import { Button, Card } from '@heroui/react';
import { sileo } from 'sileo';
import { formatDay } from '@/features/absence/lib/dates';
import {
  useValidateRequest,
  useValidationRequests,
  validationRows,
} from '@/features/absence/hooks/useValidations';
import type { HolidayRequest, HomeOfficeRequest } from '@/features/absence/types';
import { ApiError } from '@/shared/api/client';

function person(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`;
}

function periodLabel(start: string, end: string): string {
  if (start === end) return formatDay(start);
  return `${formatDay(start)} – ${formatDay(end)}`;
}

function StatusMark({ validated }: { validated: boolean }) {
  return (
    <span className='inline-flex items-center gap-1.5 text-xs text-muted'>
      <span
        className={
          validated ? 'size-2.5 rounded-full bg-green-600' : 'size-2.5 rounded-full bg-blue-600'
        }
      />
      {validated ? 'Validé' : 'En attente'}
    </span>
  );
}

interface ValidationQueueProps {
  years: number[];
}

export function ValidationQueue({ years }: ValidationQueueProps) {
  const queries = useValidationRequests(years, true);
  const validate = useValidateRequest();
  const { homeOffice, holidays } = validationRows(queries);
  const isLoading = queries.some((query) => query.isPending);
  const error = queries.find((query) => query.error)?.error;

  function approve(kind: 'home' | 'holiday', id: number) {
    validate.mutate(
      { kind, id },
      {
        onError: (failure) => {
          sileo.error({
            title: 'Validation refusée',
            description:
              failure instanceof ApiError
                ? failure.detail
                : 'La validation a échoué.',
          });
        },
      },
    );
  }

  return (
    <section className='grid grid-cols-1 gap-4 xl:grid-cols-2'>
      <RequestCard
        description='Chaque jour est validé séparément.'
        empty='Aucun télétravail à valider.'
        error={error instanceof Error ? error.message : null}
        isLoading={isLoading}
        title='Télétravail'
      >
        {homeOffice.map((request) => (
          <HomeOfficeRow
            busy={
              validate.isPending &&
              validate.variables?.kind === 'home' &&
              validate.variables.id === request.id_leave
            }
            key={request.id_leave}
            request={request}
            onValidate={() => approve('home', request.id_leave)}
          />
        ))}
      </RequestCard>
      <RequestCard
        description='Une période continue est validée en une fois.'
        empty='Aucun congé à valider.'
        error={null}
        isLoading={isLoading}
        title='Congés'
      >
        {holidays.map((request) => (
          <HolidayRow
            busy={
              validate.isPending &&
              validate.variables?.kind === 'holiday' &&
              validate.variables.id === request.id_holiday
            }
            key={request.id_holiday}
            request={request}
            onValidate={() => approve('holiday', request.id_holiday)}
          />
        ))}
      </RequestCard>
    </section>
  );
}

function RequestCard({
  title,
  description,
  empty,
  isLoading,
  error,
  children,
}: {
  title: string;
  description: string;
  empty: string;
  isLoading: boolean;
  error: string | null;
  children: ReactNode;
}) {
  const items = Array.isArray(children) ? children : [children];
  const visible = items.filter(Boolean);

  return (
    <Card>
      <Card.Header>
        <h2 className='text-base font-semibold text-foreground'>{title}</h2>
        <p className='mt-1 text-sm text-muted'>{description}</p>
      </Card.Header>
      <Card.Content className='flex flex-col gap-3'>
        {error ? <p className='text-sm text-danger'>{error}</p> : null}
        {isLoading ? (
          <p className='text-sm text-muted'>Chargement…</p>
        ) : visible.length === 0 ? (
          <p className='text-sm text-muted'>{empty}</p>
        ) : (
          <ul className='flex flex-col gap-3'>{children}</ul>
        )}
      </Card.Content>
    </Card>
  );
}

function HomeOfficeRow({
  request,
  busy,
  onValidate,
}: {
  request: HomeOfficeRequest;
  busy: boolean;
  onValidate: () => void;
}) {
  const validated = request.validated_by !== null;
  return (
    <li className='flex items-center justify-between gap-3'>
      <div>
        <p className='text-sm font-medium text-foreground'>
          {person(request.first_name, request.last_name)}
        </p>
        <p className='text-xs text-muted capitalize'>{formatDay(request.date)}</p>
      </div>
      {validated ? (
        <StatusMark validated />
      ) : (
        <div className='flex items-center gap-3'>
          <StatusMark validated={false} />
          <Button isDisabled={busy} size='sm' onPress={onValidate}>
            Valider
          </Button>
        </div>
      )}
    </li>
  );
}

function HolidayRow({
  request,
  busy,
  onValidate,
}: {
  request: HolidayRequest;
  busy: boolean;
  onValidate: () => void;
}) {
  const validated = request.validated_by !== null;
  return (
    <li className='flex items-center justify-between gap-3'>
      <div>
        <p className='text-sm font-medium text-foreground'>
          {person(request.first_name, request.last_name)}
        </p>
        <p className='text-xs text-muted capitalize'>
          {periodLabel(request.start_date, request.end_date)}
        </p>
      </div>
      {validated ? (
        <StatusMark validated />
      ) : (
        <div className='flex items-center gap-3'>
          <StatusMark validated={false} />
          <Button isDisabled={busy} size='sm' onPress={onValidate}>
            Valider
          </Button>
        </div>
      )}
    </li>
  );
}
