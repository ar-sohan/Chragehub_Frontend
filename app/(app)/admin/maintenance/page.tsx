'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { TicketList } from '@/components/maintenance/ticket-list';
import { Pagination } from '@/components/ui/data';
import { Select } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { api } from '@/lib/api';
import type { Paginated, Ticket } from '@/lib/types';

const STATUSES: Array<[string, string]> = [
  ['active', 'Still being worked on'],
  ['OPEN', 'No technician yet'],
  ['RESOLVED', 'Fixed, waiting for confirmation'],
  ['CLOSED', 'Closed'],
  ['', 'Everything'],
];

export default function AdminMaintenancePage() {
  const [status, setStatus] = useState('active');
  const [severity, setSeverity] = useState('');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['tickets', 'admin', status, severity, page],
    queryFn: () =>
      api.get<Paginated<Ticket>>('/maintenance/tickets', {
        active: status === 'active' || undefined,
        status: status && status !== 'active' ? status : undefined,
        severity: severity || undefined,
        page,
      }),
    placeholderData: (prev) => prev,
  });
  return (
    <>
      <PageHeader title="Maintenance" description="Open a ticket to assign a technician or follow the repair." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select aria-label="Status" className="w-72" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          {STATUSES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select aria-label="Severity" className="w-44" value={severity} onChange={(e) => (setSeverity(e.target.value), setPage(1))}>
          <option value="">Any severity</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </Select>
      </div>
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState title="Nothing here" />
      ) : (
        <TicketList tickets={q.data.items} />
      )}
      {q.data ? <Pagination page={page} pageCount={q.data.pageCount} onPage={setPage} /> : null}
    </>
  );
}
