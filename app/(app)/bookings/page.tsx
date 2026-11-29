'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { RequireRole } from '@/components/app-shell';
import { BayPlate } from '@/components/ui/bay-plate';
import { ButtonLink } from '@/components/ui/button';
import { Pagination, Tabs } from '@/components/ui/data';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { StatusTag } from '@/components/ui/status';
import { api } from '@/lib/api';
import { bdt, formatWindow } from '@/lib/format';
import type { Booking, Paginated } from '@/lib/types';

export default function MyBookingsPage() {
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['bookings', scope, page],
    queryFn: () => api.get<Paginated<Booking>>('/bookings', { scope, page }),
  });

  return (
    <RequireRole roles={['DRIVER']}>
      <PageHeader title="My bookings" actions={<ButtonLink href="/">Find a bay</ButtonLink>} />
      <Tabs
        value={scope}
        onChange={(s) => {
          setScope(s);
          setPage(1);
        }}
        items={[
          { value: 'upcoming', label: 'Upcoming' },
          { value: 'past', label: 'Past and cancelled' },
        ]}
      />
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState
          title={scope === 'upcoming' ? 'Nothing booked yet' : 'No past bookings'}
          body={scope === 'upcoming' ? 'Find a garage near you and hold a bay in under a minute.' : undefined}
          action={scope === 'upcoming' ? <ButtonLink href="/">Find a bay</ButtonLink> : undefined}
        />
      ) : (
        <ul className="divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
          {q.data.items.map((b) => (
            <li key={b.id}>
              <Link href={`/bookings/${b.id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-concrete/50 sm:px-5">
                <BayPlate bay={b.bay} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{b.garage.name}</p>
                  <p className="num text-sm text-ink-2">{formatWindow(b.startsAt, b.endsAt)}</p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="num font-semibold">{bdt(b.amount)}</p>
                  <p className="text-xs text-ink-3">{b.reference}</p>
                </div>
                <StatusTag status={b.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {q.data ? <Pagination page={page} pageCount={q.data.pageCount} onPage={setPage} /> : null}
    </RequireRole>
  );
}
