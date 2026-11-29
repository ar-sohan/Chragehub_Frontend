'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/form';
import { ErrorState, Skeleton } from '@/components/ui/layout';
import { api, errorText } from '@/lib/api';
import { bdt } from '@/lib/format';

interface Session {
  merchant: string;
  reference: string;
  description: string;
  amount: number;
  customerEmail: string;
  status: 'open' | 'succeeded' | 'failed';
  returnUrl: string;
  testCards: Array<{ number: string; outcome: string }>;
}

/** Path only, so the redirect can never leave this site. */
const localPath = (url: string) => {
  try {
    const u = new URL(url, window.location.origin);
    return `${u.pathname}${u.search}`;
  } catch {
    return '/bookings';
  }
};

const groups = (n: string) => n.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');

/**
 * Stand-in for a payment provider's hosted checkout page. It looks like a
 * separate service on purpose, and says plainly that it's a sandbox.
 */
export default function SandboxCheckoutPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [number, setNumber] = useState('');
  const router = useRouter();
  const session = useQuery({
    queryKey: ['sandbox-session', sessionId],
    queryFn: () => api.get<Session>(`/payments/sandbox/sessions/${sessionId}`),
    retry: false,
  });
  const pay = useMutation({
    mutationFn: (body: unknown) =>
      api.post<{ status: 'succeeded' | 'failed'; message: string; returnUrl: string }>(
        `/payments/sandbox/sessions/${sessionId}/pay`,
        body,
      ),
  });

  useEffect(() => {
    if (!pay.data) return;
    const t = setTimeout(() => router.push(localPath(pay.data.returnUrl)), 1600);
    return () => clearTimeout(t);
  }, [pay.data, router]);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const [mm, yy] = String(f.get('expiry')).split('/').map((s) => Number(s.trim()));
    pay.mutate({ number, expMonth: mm, expYear: yy, cvc: f.get('cvc'), name: f.get('name') || undefined });
  };

  return (
    <div className="min-h-dvh bg-[#e9ecef]">
      <div className="bg-mark py-1.5 text-center text-sm font-semibold text-ink">
        Sandbox gateway. Test cards only; no real money moves.
      </div>
      <main className="mx-auto max-w-md px-4 py-10">
        <p className="mb-4 flex items-center gap-2 text-sm text-ink-2">
          <Lock className="size-4" aria-hidden /> Secure checkout
        </p>
        {session.isPending ? (
          <Skeleton className="h-96" />
        ) : session.isError ? (
          <ErrorState error={session.error} />
        ) : (
          <div className="rounded-[var(--radius-lg)] border border-line bg-surface">
            <div className="border-b border-line p-6">
              <p className="text-sm text-ink-2">Pay {session.data.merchant}</p>
              <p className="num mt-1 font-display text-4xl font-semibold">{bdt(session.data.amount)}</p>
              <p className="mt-1 text-sm text-ink-2">
                {session.data.description}, booking {session.data.reference}
              </p>
            </div>

            {pay.data ? (
              <div className="p-6" role="status">
                <p className={`font-display text-2xl font-semibold ${pay.data.status === 'succeeded' ? 'text-charge' : 'text-fault'}`}>
                  {pay.data.status === 'succeeded' ? 'Payment approved' : pay.data.message}
                </p>
                <p className="mt-1 text-ink-2">Taking you back to ChargeHub…</p>
              </div>
            ) : session.data.status !== 'open' ? (
              <div className="p-6">
                <p className="text-ink-2">This checkout is already completed.</p>
                <a href={localPath(session.data.returnUrl)} className="mt-3 inline-block font-semibold text-park">
                  Back to ChargeHub
                </a>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4 p-6">
                <Field label="Card number">
                  {(p) => (
                    <Input
                      {...p}
                      value={number}
                      onChange={(e) => setNumber(groups(e.target.value))}
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="1234 5678 9012 3456"
                      required
                      className="num w-full tracking-wider"
                    />
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Expiry (MM/YY)">
                    {(p) => <Input {...p} name="expiry" placeholder="12/30" required pattern="\d{1,2}\s*/\s*\d{2,4}" autoComplete="cc-exp" />}
                  </Field>
                  <Field label="CVC">{(p) => <Input {...p} name="cvc" inputMode="numeric" required pattern="\d{3,4}" autoComplete="cc-csc" />}</Field>
                </div>
                <Field label="Name on card">{(p) => <Input {...p} name="name" autoComplete="cc-name" />}</Field>
                <FormError message={pay.error ? errorText(pay.error) : null} />
                <Button size="lg" className="w-full" loading={pay.isPending}>
                  Pay {bdt(session.data.amount)}
                </Button>
                <div className="border-t border-line pt-4">
                  <p className="mb-2 text-sm font-semibold">Test cards</p>
                  <ul className="space-y-1 text-sm">
                    {session.data.testCards.map((c) => (
                      <li key={c.number}>
                        <button type="button" onClick={() => setNumber(groups(c.number))} className="num text-park hover:underline">
                          {groups(c.number)}
                        </button>{' '}
                        <span className="text-ink-3">{c.outcome}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-ink-3">Any future expiry and any 3-digit CVC.</p>
                </div>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
