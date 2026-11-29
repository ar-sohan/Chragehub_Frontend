'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Smartphone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/layout';
import { api, errorText } from '@/lib/api';
import { cn } from '@/lib/cn';
import { bdt } from '@/lib/format';
import { formData } from '@/lib/forms';
import type { Booking, PaymentMethod, PaymentMethods } from '@/lib/types';

/** Card goes to the hosted checkout; bKash/Nagad collect the TrxID for an admin to verify. */
export function PaymentOptions({ booking }: { booking: Booking }) {
  const qc = useQueryClient();
  const methods = useQuery({ queryKey: ['payment-methods'], queryFn: () => api.get<PaymentMethods>('/payments/methods'), staleTime: Infinity });
  const [method, setMethod] = useState<PaymentMethod>('CARD');
  const router = useRouter();
  // One key per payment attempt: double-clicks reuse it, a retry after a decline gets a new one.
  const [attemptKey] = useState(() => crypto.randomUUID());

  const checkout = useMutation({
    mutationFn: () =>
      api.post<{ checkoutUrl: string }>('/payments/checkout', {
        bookingId: booking.id,
        idempotencyKey: attemptKey,
      }),
    onSuccess: ({ checkoutUrl }) => {
      // The hosted page lives on this site; keep the browser on the same origin.
      const u = new URL(checkoutUrl, window.location.origin);
      router.push(`${u.pathname}${u.search}`);
    },
  });

  const manual = useMutation({
    mutationFn: (body: Record<string, string>) => api.post('/payments/manual', { bookingId: booking.id, method, ...body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['booking', booking.id] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });

  if (methods.isPending) return <Skeleton className="h-40" />;
  const options = methods.data?.methods ?? [];
  const selected = options.find((m) => m.method === method);

  const submitManual = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    manual.mutate(formData(e.currentTarget));
  };

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="How do you want to pay?" className="grid gap-2 sm:grid-cols-3">
        {options.map((m) => (
          <button
            key={m.method}
            role="radio"
            aria-checked={method === m.method}
            onClick={() => setMethod(m.method)}
            className={cn(
              'flex items-center gap-2 rounded-[var(--radius-md)] border bg-surface px-3 py-3 text-left font-semibold',
              method === m.method ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink-2',
            )}
          >
            {m.kind === 'instant' ? <CreditCard className="size-5" aria-hidden /> : <Smartphone className="size-5" aria-hidden />}
            {m.label}
          </button>
        ))}
      </div>

      {selected?.kind === 'instant' ? (
        <div className="space-y-3">
          <p className="text-ink-2">{selected.instructions}</p>
          {methods.data?.sandbox ? (
            <p className="rounded-[var(--radius-md)] bg-mark-soft px-3 py-2 text-sm text-mark-ink">
              Sandbox mode: use test card 4242 4242 4242 4242. No real money moves.
            </p>
          ) : null}
          <FormError message={checkout.error ? errorText(checkout.error) : null} />
          <Button size="lg" variant="charge" loading={checkout.isPending || checkout.isSuccess} onClick={() => checkout.mutate()}>
            Pay {bdt(booking.amount)} by card
          </Button>
        </div>
      ) : selected ? (
        <form onSubmit={submitManual} className="space-y-4">
          <ol className="list-decimal space-y-1 pl-5 text-ink-2">
            <li>
              Open {selected.label} and choose <strong className="text-ink">Send Money</strong>.
            </li>
            <li>
              Send <strong className="num text-ink">{bdt(booking.amount)}</strong> to{' '}
              <strong className="num text-ink">{selected.merchantNumber}</strong>, reference {booking.reference}.
            </li>
            <li>Enter the transaction ID from the confirmation SMS below.</li>
          </ol>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Transaction ID (TrxID)">
              {(p) => <Input {...p} name="walletTxnId" required minLength={8} className="w-full uppercase" placeholder="9KD7XQ2M1A" />}
            </Field>
            <Field label={`Your ${selected.label} number`}>
              {(p) => <Input {...p} name="payerAccount" type="tel" required placeholder="01XXXXXXXXX" />}
            </Field>
          </div>
          <FormError message={manual.error ? errorText(manual.error) : null} />
          <Button size="lg" variant="charge" loading={manual.isPending}>
            Submit for verification
          </Button>
          <p className="text-sm text-ink-3">The bay stays held while an admin checks the payment, usually within minutes.</p>
        </form>
      ) : null}
    </div>
  );
}
