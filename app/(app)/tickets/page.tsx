'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import { NewTicketDialog } from '@/components/maintenance/new-ticket-dialog';
import { TicketList } from '@/components/maintenance/ticket-list';
import { Button } from '@/components/ui/button';
import { Pagination, Tabs } from '@/components/ui/data';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Paginated, Ticket } from '@/lib/types';

const TITLE = {
  DRIVER: ['Reported issues', 'Problems you reported at garages, and what happened next.'],
  GARAGE_OWNER: ['Maintenance', 'Faults, upgrades and inspections at your garages.'],
  TECHNICIAN: ['Job history', 'Every job you have taken.'],
  ADMIN: ['Maintenance', ''],
} as const;

export default function TicketsPage() {
  const { user } = useSession();
  const [tab, setTab] = useState<'active' | 'all'>('active');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const q = useQuery({
    queryKey: ['tickets', 'list', tab, page],
    queryFn: () => api.get<Paginated<Ticket>>('/maintenance/tickets', { active: tab === 'active' || undefined, page }),
  });
  if (!user) return null;
  const [title, description] = TITLE[user.role];

  return (
    <>
      <PageHeader
        title={title}
        description={description || undefined}
        actions={
          user.role === 'GARAGE_OWNER' ? (
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Request maintenance
            </Button>
          ) : null
        }
      />
      <Tabs
        value={tab}
        onChange={(t) => {
          setTab(t);
          setPage(1);
        }}
        items={[
          { value: 'active', label: 'Open' },
          { value: 'all', label: 'All' },
        ]}
      />
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState
          title={tab === 'active' ? 'Nothing open' : 'No tickets yet'}
          body={user.role === 'DRIVER' ? 'Report a problem from the booking page of the bay you used.' : undefined}
        />
      ) : (
        <TicketList tickets={q.data.items} />
      )}
      {q.data ? <Pagination page={page} pageCount={q.data.pageCount} onPage={setPage} /> : null}
      {user.role === 'GARAGE_OWNER' ? <NewTicketDialog open={creating} onClose={() => setCreating(false)} /> : null}
    </>
  );
}
