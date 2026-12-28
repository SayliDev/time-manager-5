import { Check, Clock, House, Sun, Umbrella, Xmark } from '@gravity-ui/icons';
import { Children, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Card } from '@heroui/react';
import { sileo } from 'sileo';
import { formatDay } from '@/shared/lib/format';
import {
  useRejectRequest,
  useValidateRequest,
  useValidationRequests,
  validationRows,
} from '@/features/absence/hooks/useValidations';
import type { HolidayRequest, HomeOfficeRequest } from '@/features/absence/types';
import { fullName } from '@/features/users/lib/names';
import { ApiError } from '@/shared/api/client';
import { ValidationChip } from '@/shared/ui/StatusChips';
import { UserAvatar } from '@/shared/ui/UserAvatar';

function periodLabel(start: string, end: string): string {
  if (start === end) return formatDay(start);
  return `${formatDay(start)} – ${formatDay(end)}`;
}

interface ValidationQueueProps {
  years: number[];
}

export function ValidationQueue({ years }: ValidationQueueProps) {
  const queries = useValidationRequests(years, true);
  const validate = useValidateRequest();
  const rejectMutation = useRejectRequest();
  const { homeOffice, holidays } = validationRows(queries);
  const isLoading = queries.some((query) => query.isPending);
  const error = queries.find((query) => query.error)?.error;
  const pendingHome = homeOffice.filter((request) => request.validatedBy === null);
  const validatedHome = homeOffice.filter((request) => request.validatedBy !== null);
  const pendingHolidays = holidays.filter((request) => request.validatedBy === null);
  const validatedHolidays = holidays.filter((request) => request.validatedBy !== null);

  const [batchBusy, setBatchBusy] = useState(false);

  function approve(kind: 'home' | 'holiday', id: number) {
    validate.mutate(
      { kind, id },
      {
        onSuccess: () => {
          sileo.success({
            title: 'Demande validée',
            description:
              kind === 'home'
                ? 'Le jour de télétravail a été validé.'
                : 'La période de congés a été validée.',
          });
        },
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

  function deny(kind: 'home' | 'holiday', id: number) {
    rejectMutation.mutate(
      { kind, id },
      {
        onSuccess: () => {
          sileo.success({
            title: 'Demande refusée',
            description:
              kind === 'home'
                ? 'Le jour de télétravail a été refusé.'
                : 'La période de congés a été refusée.',
          });
        },
        onError: (failure) => {
          sileo.error({
            title: 'Refus échoué',
            description:
              failure instanceof ApiError
                ? failure.detail
                : 'Le refus a échoué.',
          });
        },
      },
    );
  }

  const approveAll = useCallback(
    async (kind: 'home' | 'holiday', ids: number[]) => {
      setBatchBusy(true);
      const results = await Promise.allSettled(
        ids.map((id) => validate.mutateAsync({ kind, id })),
      );
      setBatchBusy(false);
      const ok = results.filter((r) => r.status === 'fulfilled').length;
      const fail = results.length - ok;
      if (ok > 0)
        sileo.success({
          title: `${ok} demande${ok > 1 ? 's' : ''} validée${ok > 1 ? 's' : ''}`,
        });
      if (fail > 0)
        sileo.error({
          title: `${fail} validation${fail > 1 ? 's' : ''} échouée${fail > 1 ? 's' : ''}`,
        });
    },
    [validate],
  );

  return (
    <section className='grid grid-cols-1 gap-4 xl:grid-cols-2'>
      <RequestCard
        description='Chaque jour est validé séparément.'
        emptyPending='Aucun télétravail à valider.'
        emptyValidated='Aucun télétravail validé.'
        error={error ? 'Impossible de récupérer les jours de télétravail.' : null}
        isLoading={isLoading}
        onValidateAll={
          pendingHome.length > 0
            ? () => approveAll('home', pendingHome.map((r) => r.id))
            : undefined
        }
        batchBusy={batchBusy}
        pending={pendingHome.map((request) => (
          <HomeOfficeRow
            busy={
              batchBusy ||
              (validate.isPending &&
                validate.variables?.kind === 'home' &&
                validate.variables.id === request.id)
            }
            key={request.id}
            request={request}
            onValidate={() => approve('home', request.id)}
            onReject={() => deny('home', request.id)}
          />
        ))}
        icon={<House aria-hidden className='size-4 shrink-0' />}
        title='Télétravail'
        validated={validatedHome.map((request) => (
          <HomeOfficeRow
            busy={false}
            key={request.id}
            request={request}
            onValidate={() => undefined}
          />
        ))}
      />
      <RequestCard
        description='Une période continue est validée en une fois.'
        emptyPending='Aucun congé à valider.'
        emptyValidated='Aucun congé validé.'
        error={error ? 'Impossible de récupérer les jours de congés.' : null}
        isLoading={isLoading}
        onValidateAll={
          pendingHolidays.length > 0
            ? () => approveAll('holiday', pendingHolidays.map((r) => r.id))
            : undefined
        }
        batchBusy={batchBusy}
        pending={pendingHolidays.map((request) => (
          <HolidayRow
            busy={
              batchBusy ||
              (validate.isPending &&
                validate.variables?.kind === 'holiday' &&
                validate.variables.id === request.id)
            }
            key={request.id}
            request={request}
            onValidate={() => approve('holiday', request.id)}
            onReject={() => deny('holiday', request.id)}
          />
        ))}
        icon={
          <span aria-hidden className='inline-flex shrink-0 items-center gap-0.5'>
            <Umbrella className='size-4' />
            <Sun className='size-3.5' />
          </span>
        }
        title='Congés'
        validated={validatedHolidays.map((request) => (
          <HolidayRow
            busy={false}
            key={request.id}
            request={request}
            onValidate={() => undefined}
          />
        ))}
      />
    </section>
  );
}

const VISIBLE_ROWS = 10;

function RequestCard({
  title,
  icon,
  description,
  emptyPending,
  emptyValidated,
  isLoading,
  error,
  pending,
  validated,
  onValidateAll,
  batchBusy,
}: {
  title: string;
  icon?: ReactNode;
  description: string;
  emptyPending: string;
  emptyValidated: string;
  isLoading: boolean;
  error: string | null;
  pending: ReactNode[];
  validated: ReactNode[];
  onValidateAll?: () => void;
  batchBusy?: boolean;
}) {
  return (
    <Card>
      <Card.Header>
        <h2 className='flex items-center gap-2 text-base font-semibold text-foreground'>
          {icon}
          {title}
        </h2>
        <p className='mt-1 text-sm text-muted'>{description}</p>
      </Card.Header>
      <Card.Content className='flex flex-col gap-3'>
        {error ? <p className='text-sm text-danger'>{error}</p> : null}
        {isLoading ? (
          <p className='text-sm text-muted'>Chargement…</p>
        ) : (
          <div className='grid grid-cols-1 gap-3 md:grid-cols-2'>
            <RequestColumn
              empty={emptyPending}
              items={pending}
              title='À valider'
              tone='pending'
              onValidateAll={onValidateAll}
              batchBusy={batchBusy}
            />
            <RequestColumn
              empty={emptyValidated}
              items={validated}
              title='Validé'
              tone='validated'
            />
          </div>
        )}
      </Card.Content>
    </Card>
  );
}

function RequestColumn({
  title,
  empty,
  items,
  tone,
  onValidateAll,
  batchBusy,
}: {
  title: string;
  empty: string;
  items: ReactNode[];
  tone: 'pending' | 'validated';
  onValidateAll?: () => void;
  batchBusy?: boolean;
}) {
  return (
    <div
      className={
        tone === 'pending'
          ? 'flex min-w-0 flex-col gap-3 rounded-xl bg-blue-600/15 p-3'
          : 'flex min-w-0 flex-col gap-3 rounded-xl bg-green-600/15 p-3'
      }
    >
      <div className='flex items-center justify-between gap-2'>
        <h3
          className={
            tone === 'validated'
              ? 'flex items-center gap-2 text-lg font-semibold text-success'
              : 'flex items-center gap-2 text-lg font-semibold text-accent'
          }
        >
          {tone === 'pending' ? (
            <Clock aria-hidden className='size-4 shrink-0' />
          ) : (
            <Check aria-hidden className='size-4 shrink-0' />
          )}
          {title}
          {items.length > 0 && (
            <span className='text-sm font-normal text-muted'>({items.length})</span>
          )}
        </h3>
        {onValidateAll && (
          <Button
            className='[--button-bg:oklch(0.76_0.12_253.83)] [--button-bg-hover:oklch(0.8_0.11_253.83)] [--button-bg-pressed:oklch(0.8_0.11_253.83)] [--button-fg:oklch(0.28_0.06_253.83)]'
            size='sm'
            isDisabled={batchBusy}
            isLoading={batchBusy}
            onPress={onValidateAll}
          >
            Tout valider
          </Button>
        )}
      </div>
      <RequestList empty={empty}>{items}</RequestList>
    </div>
  );
}

function RequestList({
  empty,
  children,
}: {
  empty: string;
  children: ReactNode;
}) {
  const items = Children.toArray(children);
  const visible = items.length > 0;
  const listRef = useRef<HTMLUListElement>(null);
  const [scrollHeight, setScrollHeight] = useState<number>();

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) {
      setScrollHeight(undefined);
      return;
    }
    const rows = [...list.children] as HTMLElement[];
    if (rows.length <= VISIBLE_ROWS) {
      setScrollHeight(undefined);
      return;
    }
    const first = rows[0];
    const lastVisible = rows[VISIBLE_ROWS - 1];
    setScrollHeight(
      lastVisible.offsetTop + lastVisible.offsetHeight - first.offsetTop,
    );
  }, [items.length]);

  if (!visible) {
    return <p className='text-sm text-muted'>{empty}</p>;
  }

  return (
    <ul
      className={
        scrollHeight
          ? 'tm-request-list flex min-w-0 flex-col gap-3 overflow-y-scroll pr-1'
          : 'flex min-w-0 flex-col gap-3'
      }
      ref={listRef}
      style={scrollHeight ? { maxHeight: scrollHeight } : undefined}
    >
      {children}
    </ul>
  );
}

function HomeOfficeRow({
  request,
  busy,
  onValidate,
  onReject,
}: {
  request: HomeOfficeRequest;
  busy: boolean;
  onValidate: () => void;
  onReject?: () => void;
}) {
  const validated = request.validatedBy !== null;
  const user = { id: String(request.userId), firstName: request.firstName, lastName: request.lastName };
  return (
    <li className='flex min-w-0 items-center justify-between gap-3'>
      <div className='flex min-w-0 items-center gap-3'>
        <UserAvatar size='sm' user={user} />
        <div className='min-w-0'>
          <p className='truncate text-sm font-medium text-foreground'>
            {fullName(request)}
          </p>
          <p className='truncate text-xs text-muted capitalize'>{formatDay(request.date)}</p>
        </div>
      </div>
      {validated ? (
        <span className='shrink-0'>
          <ValidationChip validated />
        </span>
      ) : (
        <div className='flex shrink-0 items-center gap-2'>
          {onReject && (
            <Button aria-label={`Refuser le télétravail de ${fullName(request)} du ${formatDay(request.date)}`} isDisabled={busy} size='sm' variant='danger' onPress={onReject}>
              <Xmark aria-hidden className='size-3.5' />
              Refuser
            </Button>
          )}
          <Button aria-label={`Valider le télétravail de ${fullName(request)} du ${formatDay(request.date)}`} isDisabled={busy} size='sm' onPress={onValidate}>
            <Check aria-hidden className='size-3.5' />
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
  onReject,
}: {
  request: HolidayRequest;
  busy: boolean;
  onValidate: () => void;
  onReject?: () => void;
}) {
  const validated = request.validatedBy !== null;
  const user = { id: String(request.userId), firstName: request.firstName, lastName: request.lastName };
  return (
    <li className='flex min-w-0 items-center justify-between gap-3'>
      <div className='flex min-w-0 items-center gap-3'>
        <UserAvatar size='sm' user={user} />
        <div className='min-w-0'>
          <p className='truncate text-sm font-medium text-foreground'>
            {fullName(request)}
          </p>
          <p className='truncate text-xs text-muted capitalize'>
            {periodLabel(request.startDate, request.endDate)}
          </p>
        </div>
      </div>
      {validated ? (
        <span className='shrink-0'>
          <ValidationChip validated />
        </span>
      ) : (
        <div className='flex shrink-0 items-center gap-2'>
          {onReject && (
            <Button aria-label={`Refuser le congé de ${fullName(request)} du ${periodLabel(request.startDate, request.endDate)}`} isDisabled={busy} size='sm' variant='danger' onPress={onReject}>
              <Xmark aria-hidden className='size-3.5' />
              Refuser
            </Button>
          )}
          <Button aria-label={`Valider le congé de ${fullName(request)} du ${periodLabel(request.startDate, request.endDate)}`} isDisabled={busy} size='sm' onPress={onValidate}>
            <Check aria-hidden className='size-3.5' />
            Valider
          </Button>
        </div>
      )}
    </li>
  );
}
