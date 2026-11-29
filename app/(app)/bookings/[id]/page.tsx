'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Navigation } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';

import { PaymentOptions } from '@/components/booking/payment-options';
import { ReportIssueDialog } from '@/components/booking/report-issue';
import { BayPlate, BaySpec } from '@/components/ui/bay-plate';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, FormError, Input, Textarea } from '@/components/ui/form';
import { ErrorState, Facts, Panel, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { cn } from '@/lib/cn';
import { bdt, formatDateTime, formatDuration, formatTime, formatWindow } from '@/lib/format';
import { formData } from '@/lib/forms';
import { useSession } from '@/lib/session';
import type { Booking, Paginated, Payment } from '@/lib/types';

const STEPS = [
  ['Held', ['PENDING_PAYMENT']],
  ['Paid', ['PAYMENT_REVIEW', 'CONFIRMED']],
  ['Parked', ['CHECKED_IN']],
  ['Done', ['COMPLETED']],
] as const;

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const returning = useSearchParams().get('payment');
  const { user } = useSession();
  const qc = useQueryClient();
  const toast = useToast();
  const now = useNow();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const q = useQuery({
    queryKey: ['booking', id],
    queryFn: () => api.get<Booking>(`/bookings/${id}`),
    // Card results arrive by webhook a moment after the redirect back.
    refetchInterval: (query) => (returning && query.state.data?.status === 'PENDING_PAYMENT' ? 2000 : false),
  });
  const b = q.data;
  const isDriver = user?.id === b?.driverId;

  const payments = useQuery({
    queryKey: ['payments', 'booking', b?.reference, b?.status],
    queryFn: () => api.get<Paginated<Payment>>('/payments', { q: b!.reference, pageSize: 10 }),
    enabled: Boolean(b && isDriver),
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['booking', id] });
    void qc.invalidateQueries({ queryKey: ['bookings'] });
  };
  const checkIn = useMutation({
    mutationFn: () => api.post<Booking>(`/bookings/${id}/check-in`),
    onSuccess: () => {
      toast('Checked in. Enjoy your stay.');
      refresh();
    },
  });
  const checkOut = useMutation({
    mutationFn: (energyKwh?: number) => api.post<Booking>(`/bookings/${id}/check-out`, { energyKwh }),
    onSuccess: () => {
      toast('Checked out');
      refresh();
    },
  });
  const cancel = useMutation({
    mutationFn: (reason?: string) => api.post<Booking>(`/bookings/${id}/cancel`, { reason }),
    onSuccess: () => {
      setCancelOpen(false);
      toast('Booking cancelled');
      refresh();
      void qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!b) return null;

  const start = new Date(b.startsAt).getTime();
  const end = new Date(b.endsAt).getTime();
  const holdLeft = b.holdExpiresAt ? Math.max(0, new Date(b.holdExpiresAt).getTime() - now) : 0;
  const canCheckIn = b.status === 'CONFIRMED' && now >= start - 15 * 60_000 && now < end;
  const cancellable =
    ['PENDING_PAYMENT', 'PAYMENT_REVIEW'].includes(b.status) || (b.status === 'CONFIRMED' && (!isDriver || now < start));
  const refundPercent = b.status === 'CONFIRMED' && isDriver ? (start - now >= 2 * 3_600_000 ? 100 : 50) : 100;
  const stepIndex = STEPS.findIndex(([, s]) => (s as readonly string[]).includes(b.status));
  const latestPayment = payments.data?.items[0];

  const submitCheckout = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const kwh = formData(e.currentTarget).energyKwh;
    checkOut.mutate(kwh ? Number(kwh) : undefined);
  };

  return (
    <>
      <Link
        href={user?.role === 'GARAGE_OWNER' ? '/owner/bookings' : '/bookings'}
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink"
      >
        <ChevronLeft className="size-4" /> Bookings
      </Link>

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <BayPlate bay={b.bay} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl leading-tight">{b.garage.name}</h1>
          <p className="num text-lg text-ink-2">{formatWindow(b.startsAt, b.endsAt)}</p>
        </div>
        <StatusTag status={b.status} className="h-8 px-3 text-sm" />
      </div>

      {stepIndex >= 0 ? (
        <ol className="mb-6 grid grid-cols-4 gap-1" aria-label="Booking progress">
          {STEPS.map(([label], i) => (
            <li key={label} aria-current={i === stepIndex ? 'step' : undefined}>
              <span className={cn('block h-1.5 rounded-full', i <= stepIndex ? 'bg-charge' : 'bg-line')} />
              <span className={cn('mt-1.5 block text-sm', i === stepIndex ? 'font-semibold text-ink' : 'text-ink-3')}>{label}</span>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {b.status === 'PENDING_PAYMENT' && isDriver ? (
            <Panel
              title="Pay to confirm"
              aside={
                holdLeft > 0 ? (
                  <span className="num rounded-[var(--radius-sm)] bg-mark px-2 py-0.5 text-sm font-bold text-ink" aria-live="off">
                    Held for {Math.floor(holdLeft / 60_000)}:{String(Math.floor((holdLeft % 60_000) / 1000)).padStart(2, '0')}
                  </span>
                ) : null
              }
            >
              {returning && (!latestPayment || latestPayment.status === 'INITIATED') ? (
                <p className="mb-4 rounded-[var(--radius-md)] bg-park-soft px-3 py-2 text-sm text-park">
                  Waiting for the payment result… this page updates by itself.
                </p>
              ) : null}
              {latestPayment?.status === 'FAILED' ? (
                <p className="mb-4 text-sm font-semibold text-fault">
                  Last attempt failed: {latestPayment.failureReason}. Your bay is still held; try again.
                </p>
              ) : null}
              {latestPayment?.status === 'REJECTED' ? (
                <p className="mb-4 text-sm font-semibold text-fault">
                  Your {latestPayment.method === 'BKASH' ? 'bKash' : 'Nagad'} payment wasn&apos;t verified: {latestPayment.rejectionReason}.
                </p>
              ) : null}
              <PaymentOptions booking={b} />
            </Panel>
          ) : null}

          {b.status === 'PAYMENT_REVIEW' ? (
            <Panel title="Checking your payment">
              <p className="text-ink-2">
                An admin is matching your transaction{latestPayment?.walletTxnId ? ` ${latestPayment.walletTxnId}` : ''} with the
                merchant statement. The bay stays yours meanwhile, and you&apos;ll get a notification as soon as it&apos;s confirmed.
              </p>
            </Panel>
          ) : null}

          {b.status === 'CONFIRMED' ? (
            <Panel title={canCheckIn ? 'You can check in now' : 'You are booked'}>
              <p className="mb-4 text-ink-2">
                {canCheckIn
                  ? 'Tell the guard your reference, then check in here so the garage knows you have arrived.'
                  : `Check-in opens at ${formatTime(new Date(start - 15 * 60_000))}. Show reference ${b.reference} at the gate. No-shows are released 30 minutes after the start.`}
              </p>
              <FormError message={checkIn.error ? errorText(checkIn.error) : null} />
              <Button size="lg" onClick={() => checkIn.mutate()} disabled={!canCheckIn} loading={checkIn.isPending}>
                Check in
              </Button>
            </Panel>
          ) : null}

          {b.status === 'CHECKED_IN' ? (
            <Panel title="Parked">
              <form onSubmit={submitCheckout} className="space-y-4">
                <p className="text-ink-2">
                  Checked in at {formatTime(b.checkedInAt!)}. Your slot ends at {formatTime(b.endsAt)}
                  {now > end ? `; you are ${formatDuration(Math.round((now - end) / 60_000))} over.` : '.'}
                </p>
                {b.bay.kind === 'CHARGING' ? (
                  <Field label="Energy delivered (kWh)" hint="From the charger display. Optional.">
                    {(p) => <Input {...p} name="energyKwh" type="number" step="0.1" min="0" className="w-40" />}
                  </Field>
                ) : null}
                <FormError message={checkOut.error ? errorText(checkOut.error) : null} />
                <Button size="lg" loading={checkOut.isPending}>
                  Check out
                </Button>
              </form>
            </Panel>
          ) : null}

          {['CANCELLED', 'EXPIRED', 'NO_SHOW', 'COMPLETED'].includes(b.status) ? (
            <Panel title={b.status === 'COMPLETED' ? 'Thanks for parking with us' : 'This booking is closed'}>
              <p className="mb-4 text-ink-2">
                {b.status === 'COMPLETED'
                  ? `Checked out at ${formatTime(b.checkedOutAt!)}${b.energyKwh ? `, ${b.energyKwh} kWh delivered` : ''}.`
                  : b.status === 'CANCELLED'
                    ? `Cancelled ${b.cancelledAt ? formatDateTime(b.cancelledAt) : ''}${b.cancellationReason ? `: ${b.cancellationReason}` : ''}. Refunds, if any, are listed below.`
                    : b.status === 'EXPIRED'
                      ? 'The hold ran out before payment arrived, so the bay was released.'
                      : 'Nobody checked in within 30 minutes of the start, so the bay was released.'}
              </p>
              {isDriver ? <ButtonLink href={`/garages/${b.garage.id}`}>Book this garage again</ButtonLink> : null}
            </Panel>
          ) : null}

          {isDriver && payments.data?.items.length ? (
            <Panel title="Payments" bodyClassName="p-0">
              <ul className="divide-y divide-line">
                {payments.data.items.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                    <span className="font-semibold">{p.method === 'CARD' ? (p.instrument ?? 'Card') : p.method === 'BKASH' ? 'bKash' : 'Nagad'}</span>
                    <span className="num text-ink-2">{bdt(p.amount)}</span>
                    {p.refundedAmount ? <span className="num text-ink-2">refunded {bdt(p.refundedAmount)}</span> : null}
                    <span className="text-ink-3">{formatDateTime(p.createdAt)}</span>
                    <span className="ml-auto">
                      <StatusTag status={p.status} />
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>

        <aside className="space-y-4">
          <Panel>
            <Facts
              items={[
                ['Reference', <span key="r" className="font-semibold">{b.reference}</span>],
                ['Bay', <BaySpec key="b" bay={b.bay} className="text-ink" />],
                ['Duration', formatDuration(b.durationMinutes)],
                ['Price', <span key="p" className="num">{bdt(b.amount)} ({bdt(b.hourlyRate)}/h)</span>],
                ...(b.vehiclePlate ? [['Vehicle', b.vehiclePlate] as [string, string]] : []),
                ...(user?.role !== 'DRIVER' ? [['Driver', `${b.driver.fullName}${b.driver.phone ? `, ${b.driver.phone}` : ''}`] as [string, string]] : []),
                ...(user?.role === 'GARAGE_OWNER' ? [['You earn', bdt(b.ownerEarning)] as [string, string]] : []),
              ]}
            />
          </Panel>
          <Panel>
            <p className="font-semibold">{b.garage.addressLine}</p>
            <p className="text-sm text-ink-2">{b.garage.area}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${b.garage.latitude},${b.garage.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-park hover:underline"
              >
                <Navigation className="size-4" /> Directions
              </a>
              {b.garage.contactPhone ? (
                <a href={`tel:${b.garage.contactPhone}`} className="text-sm font-semibold text-park hover:underline">
                  Call {b.garage.contactPhone}
                </a>
              ) : null}
            </div>
          </Panel>
          <div className="flex flex-col items-start gap-1">
            {cancellable ? (
              <button onClick={() => setCancelOpen(true)} className="text-sm font-semibold text-fault hover:underline">
                Cancel booking
              </button>
            ) : null}
            {isDriver && ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(b.status) ? (
              <button onClick={() => setReportOpen(true)} className="text-sm font-semibold text-ink-2 hover:text-ink hover:underline">
                Report a problem with this bay
              </button>
            ) : null}
          </div>
        </aside>
      </div>

      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this booking?"
        description={
          b.status === 'CONFIRMED'
            ? refundPercent === 100
              ? `You get a full refund of ${bdt(b.amount)}.`
              : `It starts in under 2 hours, so you get half back: ${bdt(b.amount / 2)}.`
            : b.status === 'PAYMENT_REVIEW'
              ? 'Your payment is refunded in full once an admin confirms it arrived.'
              : 'The bay is released and nothing is charged.'
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cancel.mutate(formData(e.currentTarget).reason || undefined);
          }}
          className="space-y-4"
        >
          <Field label={isDriver ? 'Reason (optional)' : 'Reason, shown to the driver'}>
            {(p) => <Textarea {...p} name="reason" required={!isDriver} minLength={isDriver ? undefined : 5} />}
          </Field>
          <FormError message={cancel.error ? errorText(cancel.error) : null} />
          <div className="flex gap-2">
            <Button variant="danger" loading={cancel.isPending}>
              Cancel booking
            </Button>
            <Button type="button" variant="quiet" onClick={() => setCancelOpen(false)}>
              Keep it
            </Button>
          </div>
        </form>
      </Dialog>

      {isDriver ? <ReportIssueDialog open={reportOpen} onClose={() => setReportOpen(false)} booking={b} /> : null}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <BookingPage />
    </Suspense>
  );
}
