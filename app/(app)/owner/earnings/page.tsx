'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Bars, Figure, Pagination, Table, Tabs, Td, Th } from '@/components/ui/data';
import { Field, FormError, Input } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Panel, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { bdt, formatDateTime } from '@/lib/format';
import type { Earnings, LedgerEntry, Paginated, Payout } from '@/lib/types';

const METHOD: Record<string, string> = { BKASH: 'bKash', NAGAD: 'Nagad', BANK: 'Bank' };

/** Always six months, so one good month doesn't fill the whole chart. */
function lastSixMonths(rows: Earnings['monthly']) {
  const byMonth = new Map(rows.map((r) => [r.month, r.amount]));
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(d);
    return { label, value: byMonth.get(key) ?? 0 };
  });
}

export default function EarningsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<'ledger' | 'payouts'>('ledger');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);

  const e = useQuery({ queryKey: ['earnings'], queryFn: () => api.get<Earnings>('/owner/earnings') });
  const ledger = useQuery({
    queryKey: ['ledger', page],
    queryFn: () => api.get<Paginated<LedgerEntry>>('/owner/earnings/ledger', { page }),
    enabled: tab === 'ledger',
  });
  const payouts = useQuery({
    queryKey: ['payouts', page],
    queryFn: () => api.get<Paginated<Payout>>('/owner/payouts', { page }),
    enabled: tab === 'payouts',
  });
  const request = useMutation({
    mutationFn: (amount?: number) => api.post<Payout>('/owner/payouts', { amount }),
    onSuccess: (p) => {
      toast(`Payout of ${bdt(p.amount)} requested`);
      setOpen(false);
      ['earnings', 'ledger', 'payouts'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
    },
  });

  if (e.isPending) return <Skeleton className="h-96" />;
  if (e.isError) return <ErrorState error={e.error} retry={() => void e.refetch()} />;
  const d = e.data;
  const canWithdraw = d.available >= d.minimumPayout && d.payoutAccount;

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const v = Number(new FormData(ev.currentTarget).get('amount'));
    request.mutate(v || undefined);
  };

  return (
    <>
      <PageHeader
        title="Earnings"
        description="You earn your share of a booking once the session is over and an admin has verified the payment."
        actions={
          <Button onClick={() => setOpen(true)} disabled={!canWithdraw}>
            Withdraw
          </Button>
        }
      />
      {!d.payoutAccount ? (
        <p className="mb-6 rounded-[var(--radius-md)] border border-mark/60 bg-mark-soft px-4 py-3 text-mark-ink">
          Add a bKash, Nagad or bank account in{' '}
          <Link href="/account" className="font-semibold underline">
            your account
          </Link>{' '}
          so we know where to send your money.
        </p>
      ) : null}

      <div className="mb-8 grid gap-6 sm:grid-cols-3">
        <Figure value={bdt(d.available)} label={`Ready to withdraw (minimum ${bdt(d.minimumPayout)})`} />
        <Figure value={bdt(d.pendingSettlement)} label="On the way: booked or awaiting payment check" />
        <Figure value={bdt(d.lifetimeEarned)} label="Earned since you joined" />
      </div>

      <Panel title="Last six months" className="mb-8">
        <Bars data={lastSixMonths(d.monthly)} format={bdt} />
      </Panel>

      <Tabs
        value={tab}
        onChange={(t) => {
          setTab(t);
          setPage(1);
        }}
        items={[
          { value: 'ledger', label: 'Statement' },
          { value: 'payouts', label: 'Payouts' },
        ]}
      />

      {tab === 'ledger' ? (
        ledger.isPending ? (
          <Skeleton className="h-40" />
        ) : !ledger.data?.items.length ? (
          <EmptyState title="Nothing settled yet" body="Your first earning appears after a driver's session ends and the payment is verified." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>What</Th>
                  <Th className="text-right">Amount</Th>
                </tr>
              </thead>
              <tbody>
                {ledger.data.items.map((l) => (
                  <tr key={l.id}>
                    <Td className="num whitespace-nowrap text-ink-2">{formatDateTime(l.createdAt)}</Td>
                    <Td>{l.description}</Td>
                    <Td className={`num text-right font-semibold ${l.amount < 0 ? 'text-ink-2' : 'text-charge'}`}>
                      {l.amount > 0 ? '+' : '−'}
                      {bdt(Math.abs(l.amount))}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageCount={ledger.data.pageCount} onPage={setPage} />
          </>
        )
      ) : payouts.isPending ? (
        <Skeleton className="h-40" />
      ) : !payouts.data?.items.length ? (
        <EmptyState title="No payouts yet" />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Requested</Th>
                <Th>To</Th>
                <Th className="text-right">Amount</Th>
                <Th>Status</Th>
                <Th>Reference</Th>
              </tr>
            </thead>
            <tbody>
              {payouts.data.items.map((p) => (
                <tr key={p.id}>
                  <Td className="num whitespace-nowrap text-ink-2">{formatDateTime(p.createdAt)}</Td>
                  <Td>
                    {METHOD[p.method]} {p.account}
                  </Td>
                  <Td className="num text-right font-semibold">{bdt(p.amount)}</Td>
                  <Td>
                    <StatusTag status={p.status} />
                  </Td>
                  <Td className="text-ink-2">{p.reference ?? p.note ?? ''}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageCount={payouts.data.pageCount} onPage={setPage} />
        </>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Withdraw earnings"
        description={d.payoutAccount ? `Sent to ${METHOD[d.payoutAccount.method]} ${d.payoutAccount.account}, usually within a working day.` : undefined}
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Amount (৳)" hint={`Up to ${bdt(d.available)}. Leave as is to withdraw everything.`}>
            {(p) => <Input {...p} name="amount" type="number" min={d.minimumPayout} max={d.available} step="0.01" defaultValue={d.available} />}
          </Field>
          <FormError message={request.error ? errorText(request.error) : null} />
          <Button loading={request.isPending}>Request payout</Button>
        </form>
      </Dialog>
    </>
  );
}
