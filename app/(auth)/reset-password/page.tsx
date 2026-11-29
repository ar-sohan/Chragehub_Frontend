'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, type FormEvent } from 'react';

import { Button, ButtonLink } from '@/components/ui/button';
import { Field, FormError, Input } from '@/components/ui/form';
import { api, errorText } from '@/lib/api';
import { formData } from '@/lib/forms';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const reset = useMutation({ mutationFn: (password: string) => api.post('/auth/reset-password', { token, password }) });

  if (!token) {
    return (
      <>
        <h1 className="text-4xl">This link is incomplete</h1>
        <p className="mt-3 text-ink-2">Open the link from the email again, or ask for a new one.</p>
        <Link href="/forgot-password" className="mt-6 inline-block font-semibold text-park hover:underline">
          Request a new link
        </Link>
      </>
    );
  }
  if (reset.isSuccess) {
    return (
      <>
        <h1 className="text-4xl">Password changed</h1>
        <p className="mt-3 text-ink-2">We signed you out everywhere else. Sign in with your new password.</p>
        <ButtonLink href="/login" className="mt-6" size="lg">
          Sign in
        </ButtonLink>
      </>
    );
  }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    reset.mutate(formData(e.currentTarget).password);
  };
  return (
    <>
      <h1 className="text-4xl">Choose a new password</h1>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="New password" hint="At least 8 characters with a letter and a number.">
          {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" required minLength={8} autoFocus />}
        </Field>
        <FormError message={reset.error ? errorText(reset.error) : null} />
        <Button size="lg" loading={reset.isPending}>
          Save new password
        </Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
