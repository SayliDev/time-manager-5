import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import type { WeeklyDto } from '@/features/dashboard/api/dashboardApi';
import { useDaily } from '@/features/dashboard/hooks/useDaily';
import { useWeekly } from '@/features/dashboard/hooks/useWeekly';
import { EntriesTable } from '@/features/time/components/EntriesTable';
import { WEEKLY_TARGET_HOURS } from '@/features/time/constants/weeklyRows';
import { useTimeEntries } from '@/features/time/hooks/useTimeEntries';
import { useTimeSummary } from '@/features/time/hooks/useTimeSummary';
import { useUsers } from '@/features/users/hooks/useUsers';
import { fullName, isManagerRole } from '@/features/users/lib/names';
import { ChartSkeleton } from '@/shared/charts/ChartSkeleton';
import { HoursBarChart } from '@/shared/charts/HoursBarChart';
import { formatDecimal, formatHours } from '@/shared/lib/format';
import { PageHeader } from '@/shared/ui/PageHeader';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';
import { StatCard, StatCardSkeleton } from '@/shared/ui/StatCard';
import {
  ArrowDownToLine,
  Calendar,
  Clock,
  TriangleExclamation,
} from '@gravity-ui/icons';
import {
  Button,
  Card,
  Chip,
  DateField,
  DateRangePicker,
  Label,
  ListBox,
  RangeCalendar,
  Select,
  Skeleton,
  Table,
  Tabs,
} from '@heroui/react';
import { sileo } from 'sileo';
import { ApiError } from '@/shared/api/client';
import { useState } from 'react';
import { today } from '@internationalized/date';
import { CURRENT_PERIODS, getPeriodRange, PERIOD_PRESETS } from '@/features/time/lib/periodPresets';
import { useTimePageData } from '@/features/time/hooks/useTimePageData';

import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { useUsers } from '@/features/users/hooks/useUsers';
import { fullName, isManagerRole } from '@/features/users/lib/names';
import { OvertimeCard } from '@/features/time/components/OvertimeCard';
import { EntriesTable } from '@/features/time/components/EntriesTable';
import { ChartSkeleton } from '@/shared/charts/ChartSkeleton';
import { HoursBarChart } from '@/shared/charts/HoursBarChart';
import { formatDecimal, formatHours } from '@/shared/lib/format';
import { PageHeader } from '@/shared/ui/PageHeader';
import { SkeletonSwap } from '@/shared/ui/SkeletonSwap';
import { StatCard, StatCardSkeleton } from '@/shared/ui/StatCard';
import {
  getLocalTimeZone,
  parseDate,
  startOfMonth,
  today,
} from '@internationalized/date';
import { useState } from 'react';
import { sileo } from 'sileo';

const statsGridClassName =
  'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-5 4xl:gap-6';

interface WeeklySummaryRow {
  id: string;
  label: string;
  range: string;
  hours: number;
  days: number;
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

function toWeeklySummaryRow(week: WeeklyDto): WeeklySummaryRow {
  return {
    id: week.start,
    label: `Semaine ${week.week}`,
    range: `${shortDate(week.start)} – ${shortDate(week.end)}`,
    hours: week.hours,
    days: week.days_worked,
  };
}

export function TimePage() {
  const [tab, setTab] = useState('daily');
  const [preset, setPreset] = useState('this-month');
  const [range, setRange] = useState(() => {
    const end = today('Europe/Paris');
    return { start: end.set({ day: 1 }), end };
  });
  const from = range.start.toString();
  const to = range.end.toString();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [period, setPeriod] = useState(() => {
    const now = today(getLocalTimeZone());
    return {
      from: startOfMonth(now).toString(),
      to: now.toString(),
    };
  });

  const { data: currentUser } = useCurrentUser();
  // Un employé ne consulte que ses propres pointages.
  const canPickEmployee = currentUser ? isManagerRole(currentUser.role) : false;
  const { data: directory = [], isLoading: usersLoading, error: usersError } = useUsers(canPickEmployee);
  const users = canPickEmployee ? directory : currentUser ? [currentUser] : [];
  const selectedId = (canPickEmployee ? pickedId : null) ?? currentUser?.id;
  const { entriesQuery, hoursQuery, weeklyQuery, summaryQuery } = useTimePageData(selectedId, from, to);
  const error = entriesQuery.error ?? hoursQuery.error ?? weeklyQuery.error ?? summaryQuery.error
    ?? (canPickEmployee ? usersError : null);

  const entries = entriesQuery.data ?? [];
  const weeklyRows = weeklyQuery.data ?? [];
  const dailyHours = (hoursQuery.data ?? []).map((day) => {
    const sessions = entries.filter((entry) => entry.date === day.date)
      .sort((a, b) => (a.arrival ?? '').localeCompare(b.arrival ?? ''));
    const status = sessions.some((entry) => entry.status === 'late')
      ? 'late' as const
      : sessions.some((entry) => entry.status === 'overtime')
        ? 'overtime' as const
        : undefined;
    const lateMinutes = Math.max(0, ...sessions.map((entry) => entry.lateMinutes ?? 0));
    const sessionTime = sessions.map((entry) =>
      `${entry.arrival ?? '—'}–${entry.departure ?? 'en cours'}`,
    ).join(' · ');
    return { ...day, status, lateMinutes, sessionTime };
  });
  const entriesQuery = useTimeEntries(selectedId, period.from, period.to);
  const dailyQuery = useDaily(selectedId, period.from, period.to);
  const weeklyQuery = useWeekly(selectedId, period.from, period.to);
  const summaryQuery = useTimeSummary(selectedId, period.from, period.to);

  const entries = entriesQuery.data ?? [];
  const weeklyRows = (weeklyQuery.data ?? []).map(toWeeklySummaryRow);
  const dimmed = (isPlaceholderData: boolean) =>
    `transition-opacity duration-300 ${isPlaceholderData ? 'opacity-50' : 'opacity-100'}`;

  const person = users.find((u) => u.id === selectedId);
  const weeklyTarget = person?.contractHours != null && person.contractHours > 0
    ? person.contractHours
    : null;
  const dailyTarget = weeklyTarget !== null ? weeklyTarget / 5 : undefined;
  const summary = summaryQuery.data;
  const averageWeekly = summary?.avg_weekly_hours ?? 0;
  const averageDelta = summary?.avg_weekly_hours_delta;
  const overtime = summary?.overtime_hours;
  const targetHint = weeklyTarget !== null
    ? `objectif ${formatDecimal(weeklyTarget)} h / semaine`
    : 'Aucun objectif contractuel défini';
  const total = summary?.total_hours ?? 0;
  const anomalies = (summary?.late_count ?? 0) + (summary?.missing_count ?? 0);

  const exportEntries = () => {
    const rows = [
      ['Date', 'Arrivée', 'Retard (min)', 'Départ', 'Heures', 'Mode', 'Statut'],
      ...entries.map((entry) => [entry.date, entry.arrival ?? '', entry.lateMinutes != null ? String(entry.lateMinutes) : '', entry.departure ?? '',
        String(entry.hours), entry.mode, entry.status]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `pointages-${selectedId}-${from}-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    sileo.success({ title: 'Export généré', description: 'Les pointages de la période ont été téléchargés.' });
  };
  const summary = summaryQuery.data;
  const anomalies = summary ? summary.late_count + summary.missing_count : 0;

  return (
    <>
      <PageHeader
        actions={
          <Button
            variant='secondary'
            isDisabled={!selectedId || entriesQuery.isPending || entriesQuery.isError}
            onPress={exportEntries}
          >
            <ArrowDownToLine />
            Exporter
          </Button>
        }
        description='Consultez le détail des arrivées, départs et heures travaillées de vos collaborateurs.'
        title='Pointages'
      />

      <Card>
        <Card.Header className='gap-3'>
          <Card.Title>Périodes en cours</Card.Title>
          <div aria-label='Périodes en cours' className='flex flex-wrap gap-2' role='group'>
            {CURRENT_PERIODS.map(({ id, label }) => (
              <Button
                aria-pressed={preset === id}
                key={id}
                variant={preset === id ? 'primary' : 'secondary'}
                onPress={() => {
                  const period = getPeriodRange(id, today('Europe/Paris'));
                  if (period) {
                    setRange(period);
                    setPreset(id);
                  }
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        </Card.Header>
        <Card.Content className='flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end'>
          {canPickEmployee ? (
            <Select
              className='w-full md:w-64'
              fullWidth
              isDisabled={usersLoading}
              value={selectedId ?? null}
              variant='secondary'
              onChange={(key) => setPickedId(String(key))}
            >
              <Label>Employé</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {users.map((u) => (
                    <ListBox.Item id={u.id} key={u.id} textValue={fullName(u)}>
                      {fullName(u)}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          ) : null}

          <Select
            className='w-full md:w-64'
            value={CURRENT_PERIODS.some(({ id }) => id === preset) ? null : preset}
            placeholder='Choisir une autre période'
            variant='secondary'
            onChange={(key) => {
              const next = String(key);
              setPreset(next);
              const period = getPeriodRange(next, today('Europe/Paris'));
              if (period) setRange(period);
            }}
          >
            <Label>Autres périodes</Label>
            <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
            <Select.Popover>
              <ListBox>
                {PERIOD_PRESETS.map(({ id, label }) => (
                  <ListBox.Item id={id} key={id} textValue={label}>
                    {label}<ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>

          <DateRangePicker
            value={range}
            onChange={(value) => {
              if (value) {
                setRange(value);
                setPreset('custom');
              }
            }}
            className='w-full md:w-80'
            endName='to'
            startName='from'
            value={{ start: parseDate(period.from), end: parseDate(period.to) }}
            onChange={(range) =>
              range &&
              setPeriod({
                from: range.start.toString(),
                to: range.end.toString(),
              })
            }
          >
            <Label>Période</Label>
            <DateField.Group fullWidth variant='secondary'>
              <DateField.Input slot='start'>
                {(segment) => <DateField.Segment segment={segment} />}
              </DateField.Input>
              <DateRangePicker.RangeSeparator />
              <DateField.Input slot='end'>
                {(segment) => <DateField.Segment segment={segment} />}
              </DateField.Input>
              <DateField.Suffix>
                <DateRangePicker.Trigger>
                  <DateRangePicker.TriggerIndicator />
                </DateRangePicker.Trigger>
              </DateField.Suffix>
            </DateField.Group>
            <DateRangePicker.Popover>
              <RangeCalendar aria-label='Choisir une période'>
                <RangeCalendar.Header>
                  <RangeCalendar.YearPickerTrigger>
                    <RangeCalendar.YearPickerTriggerHeading />
                    <RangeCalendar.YearPickerTriggerIndicator />
                  </RangeCalendar.YearPickerTrigger>
                  <RangeCalendar.NavButton slot='previous' />
                  <RangeCalendar.NavButton slot='next' />
                </RangeCalendar.Header>
                <RangeCalendar.Grid>
                  <RangeCalendar.GridHeader>
                    {(day) => (
                      <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>
                    )}
                  </RangeCalendar.GridHeader>
                  <RangeCalendar.GridBody>
                    {(date) => <RangeCalendar.Cell date={date} />}
                  </RangeCalendar.GridBody>
                </RangeCalendar.Grid>
                <RangeCalendar.YearPickerGrid>
                  <RangeCalendar.YearPickerGridBody>
                    {({ year }) => <RangeCalendar.YearPickerCell year={year} />}
                  </RangeCalendar.YearPickerGridBody>
                </RangeCalendar.YearPickerGrid>
              </RangeCalendar>
            </DateRangePicker.Popover>
          </DateRangePicker>

          <div className='flex-1' />
          <SkeletonSwap
            isLoading={!person}
            skeleton={<Skeleton className='h-5 w-28 rounded-2xl' />}
          >
            {person ? (
              <Chip color='accent' size='sm' variant='soft'>
                <Chip.Label>{fullName(person)}</Chip.Label>
              </Chip>
            ) : null}
          </SkeletonSwap>
        </Card.Content>
      </Card>

      {error ? (
        <p role='alert' className='text-sm text-danger'>
          {error instanceof ApiError ? error.detail : 'Impossible de charger les pointages.'}
        </p>
      ) : null}

      <section
        aria-label='Résumé de la période'
        aria-busy={summaryQuery.isFetching}
        className={dimmed(entriesQuery.isPlaceholderData)}
      >
        <SkeletonSwap
          isLoading={summaryQuery.isPending || summaryQuery.isFetching}
          skeleton={
            <div className={statsGridClassName}>
              <StatCardSkeleton />
              <StatCardSkeleton withDelta />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </div>
          }
        >
          <div className={statsGridClassName}>
            <StatCard
              hint={`du ${from.split('-').reverse().join('/')} au ${to.split('-').reverse().join('/')}`}
              icon={Clock}
              label='Total travaillé'
              tone='accent'
              value={summaryQuery.isError ? '—' : formatHours(total)}
            />
            <StatCard
              delta={averageDelta}
              hint={targetHint}
              icon={Calendar}
              label='Moyenne / semaine'
              tone='success'
              unit='h'
              value={summaryQuery.isError ? '—' : formatDecimal(averageWeekly)}
            />
            <OvertimeCard
              overtime={overtime}
              threshold={summary?.overtime_threshold_hours}
              isError={summaryQuery.isError}
            />
            <StatCard
              hint='retards + oublis'
              icon={TriangleExclamation}
              label='Anomalies'
              tone={anomalies > 0 ? 'danger' : 'success'}
              value={summaryQuery.isError ? '—' : String(anomalies)}
            />
          </div>
        </SkeletonSwap>
      </section>

      <Card>
        <Tabs
          selectedKey={tab}
          onSelectionChange={(key) => setTab(String(key))}
        >
          <Card.Header className='flex-row flex-wrap items-center justify-between gap-3'>
            <div>
              <div className='flex items-center gap-2'>
                <Card.Title>Détail des heures</Card.Title>
              </div>
              <Card.Description>
                Du {from.split('-').reverse().join('/')} au {to.split('-').reverse().join('/')}
              </Card.Description>
            </div>
            <Tabs.ListContainer>
              <Tabs.List aria-label='Type de vue'>
                <Tabs.Tab id='daily'>
                  Quotidien
                  <Tabs.Indicator />
                </Tabs.Tab>
                <Tabs.Tab id='weekly'>
                  <Tabs.Separator />
                  Hebdomadaire
                  <Tabs.Indicator />
                </Tabs.Tab>
              </Tabs.List>
            </Tabs.ListContainer>
          </Card.Header>

          <Card.Content>
            <Tabs.Panel className='flex flex-col gap-6' id='daily'>
              <SkeletonSwap
                isLoading={hoursQuery.isPending || hoursQuery.isFetching || entriesQuery.isPending}
                skeleton={<ChartSkeleton grouped height={200} />}
              >
                <div className={dimmed(dailyQuery.isPlaceholderData)}>
                  <HoursBarChart
                    compareModes
                    highlightStatuses
                    showDates
                    data={dailyHours}
                    height={200}
                    target={dailyTarget}
                    targetLabel={dailyTarget !== undefined ? `${formatDecimal(dailyTarget)} h` : undefined}
                  />
                </div>
              </SkeletonSwap>
              <div className={dimmed(entriesQuery.isPlaceholderData)}>
                <EntriesTable
                  showLateMinutes
                  entries={entries}
                  isLoading={entriesQuery.isPending}
                />
              </div>
            </Tabs.Panel>

            <Tabs.Panel
              className={dimmed(weeklyQuery.isPlaceholderData)}
              id='weekly'
            >
              <WeeklySummaryTable
                isLoading={weeklyQuery.isPending}
                rows={weeklyRows}
                weeklyTarget={weeklyTarget}
              />
            </Tabs.Panel>
          </Card.Content>
        </Tabs>
      </Card>
    </>
  );
}

interface WeeklySummaryTableProps {
  rows: readonly WeeklySummaryRow[];
  weeklyTarget: number | null;
  isLoading: boolean;
}

function WeeklySummaryTable({ rows, isLoading, weeklyTarget }: WeeklySummaryTableProps) {
  const renderTable = (loading: boolean) => (
    <Table>
      <Table.ScrollContainer>
        <Table.Content
          aria-label='Heures par semaine'
          className='min-w-[560px]'
        >
          <Table.Header>
            <Table.Column isRowHeader>Semaine</Table.Column>
            <Table.Column>Jours travaillés</Table.Column>
            <Table.Column>Total</Table.Column>
            <Table.Column>
              {weeklyTarget !== null ? `Écart vs ${formatDecimal(weeklyTarget)} h` : 'Écart vs objectif'}
            </Table.Column>
          </Table.Header>
          <Table.Body>
            {loading
              ? Array.from({ length: 4 }, (_, i) => (
                  <Table.Row id={`skeleton-${i}`} key={`skeleton-${i}`}>
                    <Table.Cell>
                      <div className='flex flex-col gap-1.5'>
                        <Skeleton className='h-3.5 w-24 rounded-md' />
                        <Skeleton className='h-3 w-28 rounded-md' />
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <Skeleton className='h-3.5 w-10 rounded-md' />
                    </Table.Cell>
                    <Table.Cell>
                      <Skeleton className='h-3.5 w-14 rounded-md' />
                    </Table.Cell>
                    <Table.Cell>
                      <Skeleton className='h-5 w-16 rounded-2xl' />
                    </Table.Cell>
                  </Table.Row>
                ))
              : rows.map((row) => {
                  const diff = weeklyTarget !== null ? row.hours - weeklyTarget : null;
                  return (
                    <Table.Row id={row.id} key={row.id}>
                      <Table.Cell>
                        <p className='text-sm font-medium'>{row.label}</p>
                        <p className='text-xs text-muted'>{row.range}</p>
                      </Table.Cell>
                      <Table.Cell>
                        <span className='tabular text-sm'>{row.days} / 5</span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className='tabular text-sm font-medium'>
                          {formatHours(row.hours)}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        {diff !== null ? (
                        <Chip
                          color={diff >= 0 ? 'success' : 'warning'}
                          size='sm'
                          variant='soft'
                        >
                          <Chip.Label className='tabular'>
                            {diff >= 0 ? '+' : ''}
                            {formatDecimal(diff)} h
                          </Chip.Label>
                        </Chip>
                        ) : <span className='text-sm text-muted'>—</span>}
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );

  return (
    <SkeletonSwap isLoading={isLoading} skeleton={renderTable(true)}>
      {renderTable(false)}
    </SkeletonSwap>
  );
}
