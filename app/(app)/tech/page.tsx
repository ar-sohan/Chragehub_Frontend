'use client';

import { useQuery } from '@tanstack/react-query';
import { LocateFixed } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { RequireRole } from '@/components/app-shell';
import { TicketList } from '@/components/maintenance/ticket-list';
import { Button } from '@/components/ui/button';
import { Figure, Pagination, Tabs } from '@/components/ui/data';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Paginated, Ticket } from '@/lib/types';

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 +
    Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export default function TechnicianHome() {
  const { user } = useSession();
  const [tab, setTab] = useState<'mine' | 'board'>('mine');
  const [page, setPage] = useState(1);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const approved = user?.status === 'ACTIVE';

  const stats = useQuery({
    queryKey: ['tickets', 'stats'],
    queryFn: () => api.get<{ completed: number; active: number; averageResolutionHours: number }>('/maintenance/stats/me'),
    enabled: approved,
  });
  const mine = useQuery({
    queryKey: ['tickets', 'mine-active'],
    queryFn: () => api.get<Paginated<Ticket>>('/maintenance/tickets', { active: true, pageSize: 50 }),
    enabled: approved,
  });
  const board = useQuery({
    queryKey: ['board', here, page],
    queryFn: () => api.get<Paginated<Ticket>>('/maintenance/board', { page, lat: here?.lat, lng: here?.lng }),
    enabled: approved && tab === 'board',
    refetchInterval: 60_000,
  });

  if (!user) return null;
  if (!approved) {
    return (
      <RequireRole roles={['TECHNICIAN']}>
        <PageHeader title="Jobs" />
        <EmptyState
          title="Waiting for approval"
          body="An admin checks your skills and certification before you can take jobs. Make sure your profile is complete so they can approve you quickly."
          action={<Link href="/account" className="font-semibold text-park hover:underline">Review your profile</Link>}
        />
      </RequireRole>
    );
  }

  const locate = () =>
    navigator.geolocation?.getCurrentPosition((p) => setHere({ lat: p.coords.latitude, lng: p.coords.longitude }));
  const boardItems = (board.data?.items ?? []).map((t) => ({
    ...t,
    distance: here ? km(here, { lat: t.garage.latitude, lng: t.garage.longitude }) : undefined,
  }));

  return (
    <RequireRole roles={['TECHNICIAN']}>
      <PageHeader title="Jobs" />
      <div className="mb-8 grid gap-6 sm:grid-cols-3">
        <Figure value={stats.data?.active ?? '–'} label="On your list" />
        <Figure value={stats.data?.completed ?? '–'} label="Fixed so far" />
        <Figure value={stats.data ? `${stats.data.averageResolutionHours} h` : '–'} label="Average time to fix" />
      </div>

      <Tabs
        value={tab}
        onChange={(t) => {
          setTab(t);
          setPage(1);
        }}
        items={[
          { value: 'mine', label: 'My jobs', count: mine.data?.total },
          { value: 'board', label: 'Job board' },
        ]}
      />

      {tab === 'mine' ? (
        mine.isPending ? (
          <Skeleton className="h-40" />
        ) : mine.isError ? (
          <ErrorState error={mine.error} retry={() => void mine.refetch()} />
        ) : !mine.data.items.length ? (
          <EmptyState
            title="No jobs on your list"
            body="Pick one up from the job board, or wait for an admin to assign you."
            action={<Button variant="secondary" onClick={() => setTab('board')}>Open the job board</Button>}
          />
        ) : (
          <TicketList tickets={mine.data.items} />
        )
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-ink-2">
              {here ? 'Nearest first.' : 'Most urgent first.'} Taking a job tells the garage owner you&apos;re on it.
            </p>
            {!here ? (
              <Button variant="secondary" size="sm" icon={<LocateFixed className="size-4" />} onClick={locate}>
                Sort by distance
              </Button>
            ) : null}
          </div>
          {board.isPending ? (
            <Skeleton className="h-40" />
          ) : board.isError ? (
            <ErrorState error={board.error} retry={() => void board.refetch()} />
          ) : !boardItems.length ? (
            <EmptyState title="The board is empty" body="New faults and upgrade requests show up here as soon as they're reported." />
          ) : (
            <>
              <TicketList tickets={boardItems} showDistance />
              <Pagination page={page} pageCount={board.data?.pageCount ?? 1} onPage={setPage} />
            </>
          )}
        </>
      )}
    </RequireRole>
  );
}
