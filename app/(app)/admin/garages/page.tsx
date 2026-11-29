'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { Pagination, Table, Tabs, Td, Th } from '@/components/ui/data';
import { Input } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { StatusTag } from '@/components/ui/status';
import { api } from '@/lib/api';
import { relative } from '@/lib/format';
import type { Garage, Paginated } from '@/lib/types';

const TABS = [
  ['PENDING_REVIEW', 'To review'],
  ['ACTIVE', 'Live'],
  ['SUSPENDED', 'Suspended'],
  ['REJECTED', 'Sent back'],
  ['', 'All'],
] as const;

export default function AdminGaragesPage() {
  const [status, setStatus] = useState<string>('PENDING_REVIEW');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const list = useQuery({
    queryKey: ['admin-garages', status, page, q],
    queryFn: () => api.get<Paginated<Garage>>('/admin/garages', { status: status || undefined, page, q: q || undefined }),
    placeholderData: (prev) => prev,
  });

  return (
    <>
      <PageHeader title="Garages" />
      <Tabs
        value={status}
        onChange={(s) => {
          setStatus(s);
          setPage(1);
        }}
        items={TABS.map(([value, label]) => ({ value, label }))}
      />
      <Input
        aria-label="Search garages"
        placeholder="Name or area"
        className="mb-4 w-64"
        onKeyDown={(e) => e.key === 'Enter' && (setQ(e.currentTarget.value.trim()), setPage(1))}
      />
      {list.isPending ? (
        <Skeleton className="h-60" />
      ) : list.isError ? (
        <ErrorState error={list.error} retry={() => void list.refetch()} />
      ) : !list.data.items.length ? (
        <EmptyState title={status === 'PENDING_REVIEW' ? 'Nothing to review' : 'No garages here'} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Garage</Th>
              <Th>Owner</Th>
              <Th className="text-right">Bays</Th>
              <Th>Status</Th>
              <Th>Updated</Th>
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((g) => (
              <tr key={g.id}>
                <Td>
                  <Link href={`/admin/garages/${g.id}`} className="font-semibold text-park hover:underline">
                    {g.name}
                  </Link>
                  <span className="block text-xs text-ink-3">
                    {g.addressLine}, {g.area}
                  </span>
                </Td>
                <Td>
                  {g.owner?.fullName}
                  <span className="block text-xs text-ink-3">{g.owner?.phone ?? g.owner?.email}</span>
                </Td>
                <Td className="num text-right">{g.bayCount}</Td>
                <Td>
                  <StatusTag status={g.status} />
                </Td>
                <Td className="text-ink-2">{relative(g.updatedAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {list.data ? <Pagination page={page} pageCount={list.data.pageCount} onPage={setPage} /> : null}
    </>
  );
}
