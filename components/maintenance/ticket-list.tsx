import Link from 'next/link';

import { BayPlate } from '@/components/ui/bay-plate';
import { StatusTag, Tag } from '@/components/ui/status';
import { relative } from '@/lib/format';
import type { Ticket } from '@/lib/types';

export const TYPE_NAME: Record<Ticket['type'], string> = {
  FAULT: 'Fault',
  UPGRADE: 'Upgrade',
  INSPECTION: 'Inspection',
};

export function TicketList({ tickets, showDistance }: { tickets: Array<Ticket & { distance?: number }>; showDistance?: boolean }) {
  return (
    <ul className="divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
      {tickets.map((t) => (
        <li key={t.id}>
          <Link href={`/tickets/${t.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-concrete/50">
            <span className="w-14 shrink-0">
              {t.bay ? <BayPlate bay={t.bay} size="sm" /> : <span className="text-xs text-ink-3">Whole garage</span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t.title}</span>
              <span className="block text-sm text-ink-2">
                {t.garage.name}, {t.garage.area}
                {showDistance && t.distance != null ? `, ${t.distance.toFixed(1)} km from you` : ''}
              </span>
              <span className="block text-xs text-ink-3">
                {t.reference}, opened {relative(t.createdAt)}
                {t.technician ? `, ${t.technician.fullName}` : ''}
              </span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {t.type !== 'FAULT' ? <Tag tone="neutral">{TYPE_NAME[t.type]}</Tag> : null}
              <StatusTag status={t.severity} />
              <StatusTag status={t.status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
