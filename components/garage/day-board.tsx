'use client';

import { BayPlate } from '@/components/ui/bay-plate';
import { cn } from '@/lib/cn';
import type { Availability, BayKind } from '@/lib/types';

export interface Selection {
  bayId: string;
  /** minutes since local midnight */
  start: number;
  duration: number;
}

export const hhmm = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const toMin = (s: string) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

/** Busy intervals of one bay in minutes since local midnight, clipped to the day. */
export function busyMinutes(av: Availability, bayId: string) {
  const day0 = new Date(av.dayStart).getTime();
  return (av.bays.find((b) => b.bayId === bayId)?.busy ?? []).map((b) => ({
    start: Math.max(0, (new Date(b.start).getTime() - day0) / 60_000),
    end: Math.min(1440, (new Date(b.end).getTime() - day0) / 60_000),
  }));
}

export function overlaps(av: Availability, sel: Selection) {
  return busyMinutes(av, sel.bayId).some((b) => b.start < sel.start + sel.duration && b.end > sel.start);
}

/**
 * The day at a garage as a schedule board: one lane per bay, taken time as
 * dark blocks, your chosen slot outlined in line-marking yellow. Click a
 * free stretch of a lane to move your slot there.
 */
export function DayBoard({
  availability,
  selection,
  onSelect,
  nowMinute,
}: {
  availability: Availability;
  selection: Selection | null;
  onSelect: (bayId: string, startMinute: number) => void;
  /** minutes since midnight if the board shows today */
  nowMinute: number | null;
}) {
  const hours = availability.openingHours;
  if (!hours) {
    return <p className="rounded-[var(--radius-md)] border border-line bg-surface px-4 py-6 text-ink-2">Closed this day.</p>;
  }
  const open = toMin(hours.open);
  const close = toMin(hours.close);
  const span = close - open;
  const pct = (m: number) => `${((Math.min(Math.max(m, open), close) - open) / span) * 100}%`;
  const step = span > 12 * 60 ? 180 : 120;
  const ticks: number[] = [];
  for (let t = Math.ceil(open / step) * step; t < close; t += step) ticks.push(t);

  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-4">
      <div className="grid grid-cols-[4.5rem_1fr] gap-x-3">
        <div />
        <div className="relative mb-1 h-5 text-xs text-ink-3" aria-hidden>
          {ticks.map((t, i) => (
            <span
              key={t}
              className={cn('num absolute -translate-x-1/2', i % 2 === 1 && 'hidden sm:inline')}
              style={{ left: pct(t) }}
            >
              {hhmm(t)}
            </span>
          ))}
        </div>

        {availability.bays.map((bay) => {
          const down = bay.status !== 'ACTIVE';
          const busy = busyMinutes(availability, bay.bayId);
          const mine = selection?.bayId === bay.bayId ? selection : null;
          const clash = mine ? overlaps(availability, mine) : false;
          return (
            <div key={bay.bayId} className="contents">
              <div className="flex h-12 items-center">
                <BayPlate bay={{ label: bay.label, kind: bay.kind as BayKind, status: bay.status }} size="sm" />
              </div>
              <div
                role={down ? undefined : 'button'}
                tabIndex={down ? -1 : 0}
                aria-label={down ? `Bay ${bay.label} is out of service` : `Choose a time on bay ${bay.label}`}
                onClick={(e) => {
                  if (down) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const minute = open + ((e.clientX - r.left) / r.width) * span;
                  onSelect(bay.bayId, Math.floor(minute / 15) * 15);
                }}
                onKeyDown={(e) => {
                  if (down || (e.key !== 'Enter' && e.key !== ' ')) return;
                  e.preventDefault();
                  onSelect(bay.bayId, selection?.start ?? open);
                }}
                className={cn(
                  'relative my-1.5 h-9 overflow-hidden rounded-[var(--radius-sm)] border',
                  down ? 'cursor-not-allowed border-fault/40' : 'cursor-pointer border-line hover:border-ink-3',
                )}
                style={
                  down
                    ? { backgroundImage: 'repeating-linear-gradient(-45deg, var(--color-fault-soft) 0 8px, #fff 8px 16px)' }
                    : {
                        backgroundImage: `repeating-linear-gradient(90deg, transparent 0 calc(${(60 / span) * 100}% - 1px), var(--color-line) calc(${(60 / span) * 100}% - 1px) ${(60 / span) * 100}%)`,
                      }
                }
              >
                {down ? (
                  <span className="absolute inset-0 flex items-center px-3 text-xs font-semibold text-fault">Out of service</span>
                ) : null}
                {busy.map((b, i) => (
                  <span
                    key={i}
                    className="absolute inset-y-0 bg-ink/80"
                    style={{ left: pct(b.start), width: `calc(${pct(b.end)} - ${pct(b.start)})` }}
                    title={`Taken ${hhmm(b.start)}–${hhmm(b.end)}`}
                  />
                ))}
                {nowMinute != null && nowMinute > open && nowMinute < close ? (
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 bg-concrete/70"
                    style={{ width: pct(nowMinute) }}
                  />
                ) : null}
                {mine ? (
                  <span
                    className={cn(
                      'absolute inset-y-0 border-[3px]',
                      clash ? 'border-fault bg-fault/20' : 'border-mark bg-mark/25',
                    )}
                    style={{ left: pct(mine.start), width: `calc(${pct(mine.start + mine.duration)} - ${pct(mine.start)})` }}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 pl-[5.25rem] text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-[2px] bg-ink/80" /> Taken
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-[2px] border-2 border-mark bg-mark/25" /> Your slot
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-[2px] border border-line" /> Free
        </span>
      </div>
    </div>
  );
}
