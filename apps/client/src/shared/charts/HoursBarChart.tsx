import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DayHours } from '@/features/time/types';
import { splitDailyHours } from './lib/splitDailyHours';
import { ChartTooltip } from './ChartTooltip';

interface HoursBarChartProps {
  data: DayHours[];
  target?: number;
  targetLabel?: string;
  height?: number;
  unit?: string;
  /** Affiche présentiel vs télétravail côte à côte. */
  compareModes?: boolean;
  highlightStatuses?: boolean;
  showDates?: boolean;
}

export function HoursBarChart({
  data,
  target,
  targetLabel,
  height = 260,
  unit = 'h',
  compareModes = false,
  highlightStatuses = false,
  showDates = false,
}: HoursBarChartProps) {
  const showModes =
    compareModes &&
    data.some((d) => d.onsite != null || d.remote != null);

  const chartData = highlightStatuses ? data.map((day) => splitDailyHours(day, target)) : data;

  const values = data.flatMap((d) =>
    showModes && !highlightStatuses
      ? [d.onsite ?? 0, d.remote ?? 0]
      : [d.hours + (highlightStatuses ? Math.max(0, d.lateMinutes ?? 0) / 60 : 0)]
  );
  const max = Math.max(...values, target ?? 0);
  const step = [1, 2, 5, 10, 20, 50].find((s) => (max * 1.1) / s <= 5) ?? 50;
  const ceiling = Math.ceil((max * 1.1) / step) * step;
  const ticks = Array.from({ length: ceiling / step + 1 }, (_, i) => i * step);

  return (
    <div className='w-full'>
      {highlightStatuses ? (
        <div aria-label='Légende des statuts' className='mb-2 flex flex-wrap gap-4 text-xs text-muted'>
          <span className='flex items-center gap-1.5'><span aria-hidden className='size-2 rounded-full bg-accent' />Présentiel</span>
          {showModes ? <span className='flex items-center gap-1.5'><span aria-hidden className='size-2 rounded-full bg-success' />Télétravail</span> : null}
          <span className='flex items-center gap-1.5'><span aria-hidden className='size-2 rounded-full bg-danger' />Heures supplémentaires</span>
          <span className='flex items-center gap-1.5'><span aria-hidden className='size-2 rounded-full bg-warning' />Retard (non travaillé)</span>
          {target !== undefined ? <span>Objectif travaillé : {target} h / jour</span> : null}
        </div>
      ) : null}
      <div className={highlightStatuses ? 'overflow-x-auto' : undefined}>
      <div style={{ height, minWidth: highlightStatuses ? Math.max(480, data.length * 110) : undefined }}>
      <ResponsiveContainer height='100%' width='100%'>
        <BarChart
          data={chartData}
          margin={{ top: highlightStatuses ? 40 : 8, right: 8, bottom: showModes ? 8 : 0, left: -16 }}
        >
          <CartesianGrid
            stroke='var(--separator)'
            strokeDasharray='3 3'
            vertical={false}
          />
          <XAxis
            axisLine={false}
            dataKey={showDates ? 'date' : 'day'}
            tickFormatter={showDates ? (date: string) => {
              const [, month, day] = date.split('-');
              return `${day}/${month}`;
            } : undefined}
            minTickGap={24}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            tickLine={false}
          />
          <YAxis
            axisLine={false}
            domain={[0, ceiling]}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            tickLine={false}
            ticks={ticks}
            width={44}
          />
          <Tooltip
            content={<ChartTooltip unit={unit} showStatus={highlightStatuses} />}
            isAnimationActive={false}
            cursor={{ fill: 'var(--default)', opacity: 0.5, radius: 4 }}
          />
          {showModes && !highlightStatuses ? (
            <Legend
              formatter={(value) =>
                value === 'onsite' ? 'Présentiel' : 'Télétravail'
              }
              iconSize={8}
              iconType='circle'
              wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }}
            />
          ) : null}
          {target ? (
            <ReferenceLine
              ifOverflow='extendDomain'
              label={
                targetLabel
                  ? {
                      value: targetLabel,
                      position: 'insideTopRight',
                      fill: 'var(--muted)',
                      fontSize: 11,
                    }
                  : undefined
              }
              stroke='var(--muted)'
              strokeDasharray='5 4'
              y={target}
            />
          ) : null}
          {highlightStatuses ? (
            <>
              <Bar dataKey='delayHours' stackId='daily' fill='var(--warning)' maxBarSize={44} animationDuration={600} />
              {showModes ? (
                <>
                  <Bar dataKey='regularOnsite' stackId='daily' fill='var(--accent)' maxBarSize={44} animationDuration={600} />
                  <Bar dataKey='regularRemote' stackId='daily' fill='var(--success)' maxBarSize={44} animationDuration={600} />
                </>
              ) : (
                <Bar dataKey='regularHours' stackId='daily' fill='var(--accent)' maxBarSize={44} animationDuration={600} />
              )}
              <Bar dataKey='extraHours' stackId='daily' fill='var(--danger)' maxBarSize={44} radius={[4, 4, 0, 0]} animationDuration={600}>
                <LabelList dataKey='day' position='top' fill='var(--muted)' fontSize={10} />
              </Bar>
            </>
          ) : showModes ? (
            <>
              <Bar dataKey='onsite' fill='var(--accent)' maxBarSize={28} name='onsite' radius={[4, 4, 2, 2]} animationDuration={600} />
              <Bar dataKey='remote' fill='var(--success)' maxBarSize={28} name='remote' radius={[4, 4, 2, 2]} animationDuration={600} />
            </>
          ) : (
            <Bar dataKey='hours' fill='var(--accent)' maxBarSize={44} radius={[4, 4, 2, 2]} animationDuration={600} />
          )}
        </BarChart>
      </ResponsiveContainer>
      </div>
      </div>
    </div>
  );
}
