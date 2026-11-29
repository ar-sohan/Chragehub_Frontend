'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Pagination, Table, Tabs, Td, Th } from '@/components/ui/data';
import { Field, FormError, Input, Textarea } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { bdt, formatDateTime, relative } from '@/lib/format';
import { formData } from '@/lib/forms';
import type { Paginated, Payout } from '@/lib/types';

const METHOD: Record<string, string> = { BKASH: 'bKash', NAGAD: 'Nagad', BANK: 'Bank' };

export default function AdminPayoutsPage() {
  const [status, setStatus] = useState<'REQUESTED' | 'PAID' | 'REJECTED'>('REQUESTED');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ kind: 'paid' | 'reject'; payout: Payout } | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({
    queryKey: ['admin-payouts', status, page],
    queryFn: () => api.get<Paginated<Payout>>('/admin/payouts', { status, page }),
  });
  const act = useMutation({
    mutationFn: ({ id, kind, body }: { id: string; kind: 'paid' | 'reject'; body: Record<string, string> }) =>
      api.post<Payout>(`/admin/payouts/${id}/${kind === 'paid' ? 'mark-paid' : 'reject'}`, body),
    onSuccess: (p, { kind }) => {
      toast(kind === 'paid' ? `${bdt(p.amount)} marked as sent` : 'Payout declined');
      setDialog(null);
      void qc.invalidateQueries({ queryKey: ['admin-payouts'] });
      void qc.invalidateQueries({ queryKey: ['admin-overview'] });
    },
  });

  return (
    <>
      <PageHeader title="Payouts" description="Owners withdraw their balance here. Send the money from the company account, then record the transfer ID." />
      <Tabs
        value={status}
        onChange={(s) => {
          setStatus(s);
          setPage(1);
        }}
        items={[
          { value: 'REQUESTED', label: 'To send' },
          { value: 'PAID', label: 'Sent' },
          { value: 'REJECTED', label: 'Declined' },
        ]}
      />
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState title={status === 'REQUESTED' ? 'No payouts to send' : 'Nothing here'} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Requested</Th>
              <Th>Owner</Th>
              <Th>Send to</Th>
              <Th className="text-right">Amount</Th>
              <Th>Status</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {q.data.items.map((p) => (
              <tr key={p.id}>
                <Td className="num whitespace-nowrap">
                  {formatDateTime(p.createdAt)}
                  <span className="block text-xs text-ink-3">{relative(p.createdAt)}</span>
                </Td>
                <Td>
                  {p.owner?.fullName}
                  <span className="block text-xs text-ink-3">{p.owner?.phone ?? p.owner?.email}</span>
                </Td>
                <Td className="num">
                  {METHOD[p.method]} {p.account}
                </Td>
                <Td className="num text-right font-semibold">{bdt(p.amount)}</Td>
                <Td>
                  <StatusTag status={p.status} />
                  {p.reference || p.note ? <span className="block text-xs text-ink-3">{p.reference ?? p.note}</span> : null}
                </Td>
                <Td className="whitespace-nowrap text-right">
                  {p.status === 'REQUESTED' ? (
                    <span className="inline-flex gap-1.5">
                      <Button size="sm" variant="charge" onClick={() => setDialog({ kind: 'paid', payout: p })}>
                        Mark as sent
                      </Button>
                      <Button size="sm" variant="quiet" onClick={() => setDialog({ kind: 'reject', payout: p })}>
                        Decline
                      </Button>
                    </span>
                  ) : null}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {q.data ? <Pagination page={page} pageCount={q.data.pageCount} onPage={setPage} /> : null}

      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog?.kind === 'paid' ? `Record ${bdt(dialog.payout.amount)} sent` : 'Decline payout'}
        description={dialog?.kind === 'paid' ? `To ${METHOD[dialog.payout.method]} ${dialog.payout.account}.` : 'The amount goes back to the owner’s balance.'}
      >
        {dialog ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = formData(e.currentTarget);
              act.mutate({ id: dialog.payout.id, kind: dialog.kind, body: dialog.kind === 'paid' ? { reference: v.reference } : { note: v.note } });
            }}
            className="space-y-4"
          >
            {dialog.kind === 'paid' ? (
              <Field label="Transfer ID">{(p) => <Input {...p} name="reference" required />}</Field>
            ) : (
              <Field label="Reason, shown to the owner">{(p) => <Textarea {...p} name="note" required minLength={3} />}</Field>
            )}
            <FormError message={act.error ? errorText(act.error) : null} />
            <Button variant={dialog.kind === 'paid' ? 'charge' : 'danger'} loading={act.isPending}>
              {dialog.kind === 'paid' ? 'Mark as sent' : 'Decline payout'}
            </Button>
          </form>
        ) : null}
      </Dialog>
    </>
  );
}
