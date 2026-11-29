import { cn } from '@/lib/cn';
import { connectorName } from '@/lib/format';

export interface BayLike {
  label: string;
  kind: 'PARKING' | 'CHARGING';
  connector?: string | null;
  powerKw?: number | null;
  status?: string;
}

/**
 * The bay label as it's painted on the floor: a condensed stencil number on a
 * plate whose side stripe says what kind of bay it is. Blue = parking,
 * green = charging, red = out of service.
 */
export function BayPlate({
  bay,
  size = 'md',
  className,
}: {
  bay: BayLike;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const down = bay.status === 'OUT_OF_SERVICE';
  const off = bay.status === 'DISABLED';
  const stripe = down ? 'bg-fault' : bay.kind === 'CHARGING' ? 'bg-charge' : 'bg-park';
  const dims = {
    sm: 'h-7 min-w-10 pl-2.5 pr-2 text-base',
    md: 'h-10 min-w-14 pl-3.5 pr-3 text-2xl',
    lg: 'h-14 min-w-20 pl-5 pr-4 text-4xl',
  }[size];
  return (
    <span
      className={cn(
        'relative inline-flex items-center justify-center overflow-hidden rounded-[var(--radius-sm)] border border-ink/80 bg-surface',
        'font-display font-bold leading-none tracking-wide text-ink',
        off && 'opacity-50',
        dims,
        className,
      )}
      title={`${bay.kind === 'CHARGING' ? 'Charging' : 'Parking'} bay ${bay.label}${down ? ' (out of service)' : ''}`}
    >
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0', size === 'sm' ? 'w-1' : 'w-1.5', stripe)} />
      {bay.label}
    </span>
  );
}

/** "CCS2 · 60 kW" or "Parking only" in plain words. */
export function BaySpec({ bay, className }: { bay: BayLike; className?: string }) {
  return (
    <span className={cn('text-sm text-ink-2', className)}>
      {bay.kind === 'CHARGING' && bay.connector
        ? `${connectorName(bay.connector)}, ${bay.powerKw} kW`
        : 'Parking only'}
    </span>
  );
}
