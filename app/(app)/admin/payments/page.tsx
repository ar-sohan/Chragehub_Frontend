'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Pagination, Table, Tabs, Td, Th } from '@/components/ui/data';
import { Field, FormError, Input, Textarea } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { bdt, formatDateTime, methodName, relative } from '@/lib/format';
import { formData } from '@/lib/forms';
import type { Paginated, Payment } from '@/lib/types';

type Tab = 'verify' | 'reconcile' | 'refunds' | 'all';
const TAB_STATUS: Record<Tab, string | undefined> = {
  verify: 'AWAITING_VERIFICATION',
  reconcile: 'CAPTURED',
  refunds: 'REFUND_PENDING',
  all: undefined,
};
const TAB_HELP: Record<Tab, string> = {
  verify:
    'Drivers sent money by bKash or Nagad. Find the TrxID and amount on the merchant statement, then verify (confirms the booking) or reject (the driver gets the bay back for a few minutes to pay another way).',
  reconcile: 'Card payments the gateway captured. Bookings are already confirmed; verify them against the settlement report so the owner can be paid.',
  refunds: 'Wallet payments that need money sent back. Send it from the merchant wallet, then record the transfer ID.',
  all: 'Every payment, newest first.',
};

function AdminPayments() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = (params.get('tab') as Tab) ?? 'verify';
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<{ kind: 'reject' | 'refund'; payment: Payment } | null>(null);
  const qc = useQueryClient();
  const toast = useToast();

  const summary = useQuery({
    queryKey: ['admin-payments', 'summary'],
    queryFn: () => api.get<Record<string, { count: number }>>('/admin/payments/summary'),
  });
  const q = useQuery({
    queryKey: ['admin-payments', tab, page, search],
    queryFn: () => api.get<Paginated<Payment>>('/admin/payments', { status: TAB_STATUS[tab], page, q: search || undefined }),
    placeholderData: (prev) => prev,
  });

  const done = (msg: string) => {
    toast(msg);
    setDialog(null);
    void qc.invalidateQueries({ queryKey: ['admin-payments'] });
    void qc.invalidateQueries({ queryKey: ['admin-overview'] });
  };
  const verify = useMutation({
    mutationFn: (id: string) => api.post<Payment>(`/admin/payments/${id}/verify`),
    onSuccess: (p) => done(`${p.reference} verified`),
    onError: (e) => toast(errorText(e), 'error'),
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.post<Payment>(`/admin/payments/${id}/reject`, { reason }),
    onSuccess: (p) => done(`${p.reference} rejected`),
  });
  const refund = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => api.post<Payment>(`/admin/payments/${id}/refund`, body),
    onSuccess: (p) => done(`Refund recorded for ${p.reference}`),
  });

  const count = (s: string) => summary.data?.[s]?.count;
  const setTab = (t: Tab) => {
    setPage(1);
    router.replace(`/admin/payments?tab=${t}`, { scroll: false });
  };

  const submitDialog = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!dialog) return;
    const v = formData(e.currentTarget);
    if (dialog.kind === 'reject') reject.mutate({ id: dialog.payment.id, reason: v.reason });
    else
      refund.mutate({
        id: dialog.payment.id,
        body: { amount: v.amount ? Number(v.amount) : undefined, reference: v.reference || undefined, reason: v.reason },
      });
  };

  return (
    <>
      <PageHeader title="Payments" />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'verify', label: 'To verify', count: count('AWAITING_VERIFICATION') },
          { value: 'reconcile', label: 'To reconcile', count: count('CAPTURED') },
          { value: 'refunds', label: 'Refunds due', count: count('REFUND_PENDING') },
          { value: 'all', label: 'All' },
        ]}
      />
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-[70ch] text-sm text-ink-2">{TAB_HELP[tab]}</p>
        <Input
          aria-label="Search payments"
          placeholder="TrxID, number or reference"
          className="w-64"
          onKeyDown={(e) => e.key === 'Enter' && (setSearch(e.currentTarget.value.trim()), setPage(1))}
        />
      </div>

      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState title={tab === 'all' ? 'No payments' : 'Queue is clear'} />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Received</Th>
              <Th>Method</Th>
              <Th>Transaction</Th>
              <Th className="text-right">Amount</Th>
              <Th>Booking</Th>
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
                <Td>{methodName(p)}</Td>
                <Td>
                  {p.walletTxnId ? (
                    <>
                      <span className="num font-semibold tracking-wide">{p.walletTxnId}</span>
                      <span className="num block text-xs text-ink-3">from {p.payerAccount}</span>
                    </>
                  ) : (
                    <span className="text-xs text-ink-3">{p.reference}</span>
                  )}
                </Td>
                <Td className="num text-right font-semibold">
                  {bdt(p.amount)}
                  {p.refundDueAmount ? <span className="block text-xs font-normal text-mark-ink">refund {bdt(p.refundDueAmount)}</span> : null}
                  {p.refundedAmount ? <span className="block text-xs font-normal text-ink-3">refunded {bdt(p.refundedAmount)}</span> : null}
                </Td>
                <Td>
                  <Link href={`/bookings/${p.booking?.id}`} className="font-semibold text-park hover:underline">
                    {p.booking?.reference}
                  </Link>
                  <span className="block text-xs text-ink-3">
                    {p.driver?.fullName}, {p.booking?.garage?.name}
                  </span>
                </Td>
                <Td>
                  <StatusTag status={p.status} />
                </Td>
                <Td className="whitespace-nowrap text-right">
                  <span className="inline-flex gap-1.5">
                    {['AWAITING_VERIFICATION', 'CAPTURED'].includes(p.status) ? (
                      <Button size="sm" variant="charge" loading={verify.isPending && verify.variables === p.id} onClick={() => verify.mutate(p.id)}>
                        Verify
                      </Button>
                    ) : null}
                    {p.status === 'AWAITING_VERIFICATION' ? (
                      <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: 'reject', payment: p })}>
                        Reject
                      </Button>
                    ) : null}
                    {['REFUND_PENDING', 'CAPTURED', 'VERIFIED', 'PARTIALLY_REFUNDED'].includes(p.status) ? (
                      <Button size="sm" variant={p.status === 'REFUND_PENDING' ? 'primary' : 'quiet'} onClick={() => setDialog({ kind: 'refund', payment: p })}>
                        Refund
                      </Button>
                    ) : null}
                  </span>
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
        title={dialog?.kind === 'reject' ? `Reject ${dialog.payment.walletTxnId}` : `Refund ${dialog?.payment.reference ?? ''}`}
        description={
          dialog?.kind === 'reject'
            ? 'The driver sees your reason and gets a fresh hold on the bay to pay another way.'
            : dialog?.payment.method === 'CARD'
              ? 'Card refunds go back through the gateway.'
              : `Send the money to ${dialog?.payment.payerAccount} first, then record the transfer ID here.`
        }
      >
        {dialog ? (
          <form onSubmit={submitDialog} className="space-y-4">
            {dialog.kind === 'refund' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount (৳)">
                  {(p) => (
                    <Input
                      {...p}
                      name="amount"
                      type="number"
                      step="0.01"
                      min={1}
                      defaultValue={dialog.payment.refundDueAmount || dialog.payment.amount - dialog.payment.refundedAmount}
                    />
                  )}
                </Field>
                {dialog.payment.method !== 'CARD' ? (
                  <Field label="Transfer ID">{(p) => <Input {...p} name="reference" required />}</Field>
                ) : null}
              </div>
            ) : null}
            <Field label={dialog.kind === 'reject' ? 'Reason, shown to the driver' : 'Reason'}>
              {(p) => (
                <Textarea
                  {...p}
                  name="reason"
                  required
                  minLength={dialog.kind === 'reject' ? 5 : 3}
                  defaultValue={dialog.kind === 'reject' ? 'No matching transaction on the merchant statement' : dialog.payment.status === 'REFUND_PENDING' ? 'Booking cancelled' : ''}
                />
              )}
            </Field>
            <FormError message={reject.error ? errorText(reject.error) : refund.error ? errorText(refund.error) : null} />
            <Button variant={dialog.kind === 'reject' ? 'danger' : 'primary'} loading={reject.isPending || refund.isPending}>
              {dialog.kind === 'reject' ? 'Reject payment' : 'Record refund'}
            </Button>
          </form>
        ) : null}
      </Dialog>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <AdminPayments />
    </Suspense>
  );
}
