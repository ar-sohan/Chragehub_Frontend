'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { GateActions } from '@/components/owner/gate-actions';
import { BayPlate } from '@/components/ui/bay-plate';
import { ButtonLink } from '@/components/ui/button';
import { Figure } from '@/components/ui/data';
import { EmptyState, PageHeader, Panel, Skeleton } from '@/components/ui/layout';
import { StatusTag } from '@/components/ui/status';
import { api } from '@/lib/api';
import { bdt, dhakaDate, formatTime } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Booking, Earnings, Garage, Paginated, Ticket } from '@/lib/types';

export default function OwnerTodayPage() {
  const { user } = useSession();
  const today = dhakaDate();
  const bookings = useQuery({
    queryKey: ['bookings', 'owner-today', today],
    queryFn: () => api.get<Paginated<Booking>>('/bookings', { date: today, scope: 'active', pageSize: 50 }),
    refetchInterval: 60_000,
  });
  const garages = useQuery({ queryKey: ['owner-garages'], queryFn: () => api.get<Garage[]>('/owner/garages') });
  const earnings = useQuery({ queryKey: ['earnings'], queryFn: () => api.get<Earnings>('/owner/earnings') });
  const tickets = useQuery({
    queryKey: ['tickets', 'owner-active'],
    queryFn: () => api.get<Paginated<Ticket>>('/maintenance/tickets', { active: true, pageSize: 5 }),
  });

  if (garages.data && !garages.data.length) {
    return (
      <>
        <PageHeader title={`Welcome, ${user?.fullName.split(' ')[0]}`} />
        <EmptyState
          title="List your first garage"
          body="Add your address, opening hours and bays. Once an admin approves it, drivers can book and you get paid after each session."
          action={<ButtonLink href="/owner/garages/new">Add a garage</ButtonLink>}
        />
      </>
    );
  }

  const parked = bookings.data?.items.filter((b) => b.status === 'CHECKED_IN').length ?? 0;
  const attention = garages.data?.filter((g) => g.status !== 'ACTIVE') ?? [];
  const bayDown = garages.data?.flatMap((g) => g.bays.filter((b) => b.status === 'OUT_OF_SERVICE').map((b) => ({ g, b }))) ?? [];

  return (
    <>
      <PageHeader title="Today" description={new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'full' }).format(new Date())} />

      <div className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Figure value={bookings.data?.total ?? '–'} label="Bookings today" href="/owner/bookings" />
        <Figure value={parked} label="Cars parked now" />
        <Figure value={earnings.data ? bdt(earnings.data.available) : '–'} label="Ready to withdraw" href="/owner/earnings" />
        <Figure
          value={tickets.data?.total ?? '–'}
          label="Open repairs"
          href="/tickets"
          tone={tickets.data?.total ? 'fault' : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Arrivals and departures" bodyClassName="p-0">
          {bookings.isPending ? (
            <div className="p-5">
              <Skeleton className="h-32" />
            </div>
          ) : !bookings.data?.items.length ? (
            <p className="px-5 py-6 text-ink-2">No more bookings today.</p>
          ) : (
            <ul className="divide-y divide-line">
              {bookings.data.items.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="num w-24 font-semibold">
                    {formatTime(b.startsAt)}–{formatTime(b.endsAt)}
                  </span>
                  <BayPlate bay={b.bay} size="sm" />
                  <span className="min-w-0 flex-1">
                    <Link href={`/bookings/${b.id}`} className="font-semibold hover:underline">
                      {b.driver.fullName}
                    </Link>
                    <span className="block text-xs text-ink-3">
                      {b.vehiclePlate ?? b.reference}, {b.garage.name}
                    </span>
                  </span>
                  <StatusTag status={b.status} />
                  <GateActions booking={b} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          {attention.length || bayDown.length ? (
            <Panel title="Needs your attention">
              <ul className="space-y-3 text-sm">
                {attention.map((g) => (
                  <li key={g.id}>
                    <Link href={`/owner/garages/${g.id}`} className="font-semibold hover:underline">
                      {g.name}
                    </Link>
                    <span className="mt-0.5 block">
                      <StatusTag status={g.status} />
                    </span>
                  </li>
                ))}
                {bayDown.map(({ g, b }) => (
                  <li key={b.id} className="flex items-center gap-2">
                    <BayPlate bay={b} size="sm" />
                    <span>
                      out of service at {g.name}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel title="Repairs" aside={<Link href="/tickets" className="text-sm font-semibold text-park">All</Link>}>
            {tickets.data?.items.length ? (
              <ul className="space-y-3 text-sm">
                {tickets.data.items.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tickets/${t.id}`} className="font-semibold hover:underline">
                      {t.title}
                    </Link>
                    <span className="mt-1 flex gap-1.5">
                      <StatusTag status={t.status} />
                      <StatusTag status={t.severity} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2">Nothing open. Report a fault or request an upgrade from Maintenance.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
