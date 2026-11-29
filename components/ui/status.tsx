import { cn } from '@/lib/cn';

export type Tone = 'neutral' | 'park' | 'charge' | 'mark' | 'fault' | 'muted';

const tones: Record<Tone, string> = {
  neutral: 'bg-ink/[.06] text-ink',
  muted: 'bg-ink/[.04] text-ink-3',
  park: 'bg-park-soft text-park',
  charge: 'bg-charge-soft text-charge',
  mark: 'bg-mark-soft text-mark-ink',
  fault: 'bg-fault-soft text-fault',
};

/** Every status in the product, its words and its colour, in one place. */
const STATUS: Record<string, [label: string, tone: Tone]> = {
  // bookings
  PENDING_PAYMENT: ['Waiting for payment', 'mark'],
  PAYMENT_REVIEW: ['Payment being checked', 'mark'],
  CONFIRMED: ['Confirmed', 'charge'],
  CHECKED_IN: ['Parked now', 'park'],
  COMPLETED: ['Completed', 'neutral'],
  CANCELLED: ['Cancelled', 'muted'],
  EXPIRED: ['Hold expired', 'muted'],
  NO_SHOW: ['No-show', 'fault'],
  // payments
  INITIATED: ['Checkout open', 'muted'],
  AWAITING_VERIFICATION: ['To verify', 'mark'],
  CAPTURED: ['Paid, to reconcile', 'park'],
  VERIFIED: ['Verified', 'charge'],
  FAILED: ['Failed', 'fault'],
  REJECTED: ['Rejected', 'fault'],
  REFUND_PENDING: ['Refund due', 'mark'],
  PARTIALLY_REFUNDED: ['Partly refunded', 'neutral'],
  REFUNDED: ['Refunded', 'neutral'],
  // garages
  DRAFT: ['Draft', 'muted'],
  PENDING_REVIEW: ['In review', 'mark'],
  ACTIVE: ['Live', 'charge'],
  SUSPENDED: ['Suspended', 'fault'],
  // bays
  OUT_OF_SERVICE: ['Out of service', 'fault'],
  DISABLED: ['Switched off', 'muted'],
  // tickets
  OPEN: ['Unassigned', 'mark'],
  ASSIGNED: ['Assigned', 'park'],
  IN_PROGRESS: ['Being fixed', 'park'],
  ON_HOLD: ['On hold', 'mark'],
  RESOLVED: ['Fixed, to confirm', 'charge'],
  CLOSED: ['Closed', 'neutral'],
  // users
  PENDING_APPROVAL: ['Awaiting approval', 'mark'],
  // payouts
  REQUESTED: ['Requested', 'mark'],
  PAID: ['Paid out', 'charge'],
  // severity
  LOW: ['Low', 'muted'],
  MEDIUM: ['Medium', 'neutral'],
  HIGH: ['High', 'mark'],
  CRITICAL: ['Critical', 'fault'],
};

export function statusLabel(status: string) {
  return STATUS[status]?.[0] ?? status.toLowerCase().replace(/_/g, ' ');
}

export function Tag({ tone = 'neutral', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-[var(--radius-sm)] px-2 text-xs font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusTag({ status, className }: { status: string; className?: string }) {
  const [label, tone] = STATUS[status] ?? [statusLabel(status), 'neutral' as Tone];
  return (
    <Tag tone={tone} className={className}>
      {label}
    </Tag>
  );
}
