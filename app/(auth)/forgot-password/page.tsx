'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/form';
import { api, errorText } from '@/lib/api';
import { formData } from '@/lib/forms';

export default function ForgotPasswordPage() {
  const send = useMutation({ mutationFn: (email: string) => api.post('/auth/forgot-password', { email }) });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    send.mutate(formData(e.currentTarget).email);
  };

  if (send.isSuccess) {
    return (
      <>
        <h1 className="text-4xl">Check your email</h1>
        <p className="mt-3 text-ink-2">
          If that address has an account, a reset link is on its way. It works once and expires in 30 minutes.
        </p>
        <Link href="/login" className="mt-6 inline-block font-semibold text-park hover:underline">
          Back to sign in
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="text-4xl">Reset your password</h1>
      <p className="mt-2 text-ink-2">We&apos;ll email you a link to choose a new one.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Email">{(p) => <Input {...p} name="email" type="email" autoComplete="email" required autoFocus />}</Field>
        <FormError message={send.error ? errorText(send.error) : null} />
        <div className="flex items-center gap-4">
          <Button size="lg" loading={send.isPending}>
            Send reset link
          </Button>
          <Link href="/login" className="text-sm font-semibold text-ink-2 hover:text-ink">
            Back to sign in
          </Link>
        </div>
      </form>
    </>
  );
}
