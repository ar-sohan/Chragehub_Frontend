'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { Pagination, Table, Td, Th } from '@/components/ui/data';
import { Select } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { AuditEntry, Paginated } from '@/lib/types';

const ACTIONS: Record<string, string> = {
  'payment.verify': 'Verified a payment',
  'payment.reject': 'Rejected a payment',
  'payment.refund': 'Recorded a refund',
  'payout.mark_paid': 'Sent a payout',
  'payout.reject': 'Declined a payout',
  'garage.approve': 'Approved a garage',
  'garage.reject': 'Sent a garage back',
  'garage.suspend': 'Suspended a garage',
  'user.create': 'Created an account',
  'user.approve': 'Approved a technician',
  'user.suspend': 'Suspended an account',
  'user.reactivate': 'Reactivated an account',
  'ticket.assign': 'Assigned a technician',
};

function details(meta: Record<string, unknown>) {
  return Object.entries(meta)
    .filter(([, v]) => v !== undefined && v !== '' && v !== null)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join('; ');
}

export default function AuditPage() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['audit', action, page],
    queryFn: () => api.get<Paginated<AuditEntry>>('/admin/audit-logs', { action: action || undefined, page }),
    placeholderData: (prev) => prev,
  });
  return (
    <>
      <PageHeader title="Audit log" description="Every admin action, who did it and from where. Entries can't be edited or deleted." />
      <Select aria-label="Action" className="mb-4 w-64" value={action} onChange={(e) => (setAction(e.target.value), setPage(1))}>
        <option value="">All actions</option>
        {Object.entries(ACTIONS).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState title="No entries" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>When</Th>
              <Th>Who</Th>
              <Th>What</Th>
              <Th>Details</Th>
              <Th>From</Th>
            </tr>
          </thead>
          <tbody>
            {q.data.items.map((a) => (
              <tr key={a.id}>
                <Td className="num whitespace-nowrap text-ink-2">{formatDateTime(a.createdAt)}</Td>
                <Td>{a.actor?.fullName ?? 'System'}</Td>
                <Td className="font-semibold">{ACTIONS[a.action] ?? a.action}</Td>
                <Td className="max-w-md text-xs text-ink-2">
                  <span className="num">{a.entityId?.slice(0, 8)}</span>
                  {details(a.metadata) ? ` ${details(a.metadata)}` : ''}
                </Td>
                <Td className="num text-xs text-ink-3">{a.ip}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {q.data ? <Pagination page={page} pageCount={q.data.pageCount} onPage={setPage} /> : null}
    </>
  );
}
