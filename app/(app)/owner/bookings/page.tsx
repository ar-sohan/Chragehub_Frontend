'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import { BayPlate } from '@/components/ui/bay-plate';
import { Button } from '@/components/ui/button';
import { GateActions } from '@/components/owner/gate-actions';
import { Pagination, Table, Td, Th } from '@/components/ui/data';
import { Input, Select } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { StatusTag } from '@/components/ui/status';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { bdt, dhakaDate, formatDate, formatTime } from '@/lib/format';
import type { Booking, Garage, Paginated } from '@/lib/types';

const SCOPES = [
  ['active', 'Upcoming and in progress'],
  ['past', 'Finished and cancelled'],
  ['', 'Everything'],
] as const;

function OwnerBookings() {
  const focus = useSearchParams().get('focus');
  const [scope, setScope] = useState<string>('active');
  const [garageId, setGarageId] = useState('');
  const [date, setDate] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const garages = useQuery({ queryKey: ['owner-garages'], queryFn: () => api.get<Garage[]>('/owner/garages') });
  const list = useQuery({
    queryKey: ['bookings', 'owner', scope, garageId, date, q, page],
    queryFn: () =>
      api.get<Paginated<Booking>>('/bookings', {
        scope: scope || undefined,
        garageId: garageId || undefined,
        date: date || undefined,
        q: q || undefined,
        page,
      }),
    placeholderData: (prev) => prev,
  });

  return (
    <>
      <PageHeader title="Bookings" description="Everyone booked into your garages. Check drivers in and out from here." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select aria-label="Which bookings" className="w-60" value={scope} onChange={(e) => (setScope(e.target.value), setPage(1))}>
          {SCOPES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select aria-label="Garage" className="w-56" value={garageId} onChange={(e) => (setGarageId(e.target.value), setPage(1))}>
          <option value="">All garages</option>
          {garages.data?.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <Input aria-label="Day" type="date" className="w-44" value={date} onChange={(e) => (setDate(e.target.value), setPage(1))} />
        <Button variant="quiet" onClick={() => setDate(dhakaDate())}>
          Today
        </Button>
        <Input
          aria-label="Search"
          placeholder="Reference, plate or driver"
          className="w-60"
          defaultValue={q}
          onKeyDown={(e) => e.key === 'Enter' && (setQ(e.currentTarget.value.trim()), setPage(1))}
        />
      </div>

      {list.isPending ? (
        <Skeleton className="h-60" />
      ) : list.isError ? (
        <ErrorState error={list.error} retry={() => void list.refetch()} />
      ) : !list.data.items.length ? (
        <EmptyState title="No bookings match" body="New bookings appear here the moment a driver pays." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>When</Th>
              <Th>Bay</Th>
              <Th>Driver</Th>
              <Th>Reference</Th>
              <Th className="text-right">You earn</Th>
              <Th>Status</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((b) => (
              <tr key={b.id} className={cn(focus === b.id && 'bg-mark-soft')}>
                <Td className="num whitespace-nowrap">
                  <span className="font-semibold">{formatDate(b.startsAt)}</span>
                  <span className="block text-ink-2">
                    {formatTime(b.startsAt)}–{formatTime(b.endsAt)}
                  </span>
                </Td>
                <Td>
                  <span className="flex items-center gap-2">
                    <BayPlate bay={b.bay} size="sm" />
                    <span className="hidden text-xs text-ink-3 xl:inline">{b.garage.name}</span>
                  </span>
                </Td>
                <Td>
                  {b.driver.fullName}
                  <span className="block text-xs text-ink-3">{b.vehiclePlate ?? b.driver.phone}</span>
                </Td>
                <Td>
                  <Link href={`/bookings/${b.id}`} className="font-semibold text-park hover:underline">
                    {b.reference}
                  </Link>
                </Td>
                <Td className="num text-right">{bdt(b.ownerEarning)}</Td>
                <Td>
                  <StatusTag status={b.status} />
                </Td>
                <Td className="text-right">
                  <GateActions booking={b} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {list.data ? <Pagination page={page} pageCount={list.data.pageCount} onPage={setPage} /> : null}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <OwnerBookings />
    </Suspense>
  );
}
