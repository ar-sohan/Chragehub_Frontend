'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { RequireRole } from '@/components/app-shell';
import { Pagination, Table, Td, Th } from '@/components/ui/data';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { StatusTag } from '@/components/ui/status';
import { api } from '@/lib/api';
import { bdt, formatDateTime, methodName } from '@/lib/format';
import type { Paginated, Payment } from '@/lib/types';

export default function PaymentsPage() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['payments', 'mine', page],
    queryFn: () => api.get<Paginated<Payment>>('/payments', { page }),
  });

  return (
    <RequireRole roles={['DRIVER']}>
      <PageHeader title="Payments" description="Every payment and refund on your bookings." />
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState title="No payments yet" body="Payments appear here once you pay for a booking." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Date</Th>
              <Th>Booking</Th>
              <Th>Method</Th>
              <Th className="text-right">Amount</Th>
              <Th className="text-right">Refunded</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {q.data.items.map((p) => (
              <tr key={p.id}>
                <Td className="num whitespace-nowrap text-ink-2">{formatDateTime(p.createdAt)}</Td>
                <Td>
                  {p.booking ? (
                    <Link href={`/bookings/${p.booking.id}`} className="font-semibold text-park hover:underline">
                      {p.booking.reference}
                    </Link>
                  ) : null}
                  <span className="block text-xs text-ink-3">{p.booking?.garage?.name}</span>
                </Td>
                <Td>{methodName(p)}</Td>
                <Td className="num text-right font-semibold">{bdt(p.amount)}</Td>
                <Td className="num text-right text-ink-2">{p.refundedAmount ? bdt(p.refundedAmount) : ''}</Td>
                <Td>
                  <StatusTag status={p.status} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {q.data ? <Pagination page={page} pageCount={q.data.pageCount} onPage={setPage} /> : null}
    </RequireRole>
  );
}
