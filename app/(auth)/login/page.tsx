'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/form';
import { errorText } from '@/lib/api';
import { formData } from '@/lib/forms';
import { homeFor, useSession } from '@/lib/session';

function LoginForm() {
  const { signIn } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const { email, password } = formData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const user = await signIn(email, password);
      const next = params.get('next');
      // Only follow same-site paths.
      router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(user.role));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="text-4xl">Sign in</h1>
      {params.get('expired') ? (
        <p className="mt-2 text-ink-2">Your session ended. Sign in again to carry on.</p>
      ) : (
        <p className="mt-2 text-ink-2">
          New here?{' '}
          <Link href="/register" className="font-semibold text-park underline-offset-2 hover:underline">
            Create an account
          </Link>
        </p>
      )}
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Email">{(p) => <Input {...p} name="email" type="email" autoComplete="email" required autoFocus />}</Field>
        <Field label="Password">
          {(p) => <Input {...p} name="password" type="password" autoComplete="current-password" required />}
        </Field>
        <FormError message={error} />
        <div className="flex items-center justify-between gap-4 pt-1">
          <Button size="lg" loading={busy}>
            Sign in
          </Button>
          <Link href="/forgot-password" className="text-sm font-semibold text-ink-2 hover:text-ink">
            Forgot password?
          </Link>
        </div>
      </form>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
