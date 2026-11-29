'use client';

import { BatteryCharging, Car, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox, Field, FormError, Input, Select } from '@/components/ui/form';
import { errorText } from '@/lib/api';
import { cn } from '@/lib/cn';
import { homeFor, useSession } from '@/lib/session';

type Role = 'DRIVER' | 'GARAGE_OWNER' | 'TECHNICIAN';

const ROLES: Array<{ value: Role; title: string; body: string; icon: typeof Car }> = [
  { value: 'DRIVER', title: 'I drive', body: 'Find and book parking or charging.', icon: Car },
  { value: 'GARAGE_OWNER', title: 'I have space', body: 'List bays and earn from them.', icon: BatteryCharging },
  { value: 'TECHNICIAN', title: 'I fix chargers', body: 'Take maintenance jobs nearby.', icon: Wrench },
];

const SKILLS: Array<[string, string]> = [
  ['AC_CHARGERS', 'AC chargers'],
  ['DC_FAST_CHARGERS', 'DC fast chargers'],
  ['ELECTRICAL', 'Electrical'],
  ['NETWORKING', 'Networking'],
  ['CIVIL', 'Civil works'],
  ['SAFETY_INSPECTION', 'Safety inspection'],
];

function RegisterForm() {
  const params = useSearchParams();
  const initial = (params.get('as') as Role | null) ?? 'DRIVER';
  const [role, setRole] = useState<Role>(ROLES.some((r) => r.value === initial) ? initial : 'DRIVER');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { signUp } = useSession();
  const router = useRouter();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (k: string) => ((f.get(k) as string | null) ?? '').trim() || undefined;
    const body: Record<string, unknown> = {
      fullName: str('fullName'),
      email: str('email'),
      phone: str('phone'),
      password: f.get('password'),
      role,
    };
    if (role === 'GARAGE_OWNER') {
      body.owner = { businessName: str('businessName'), payoutMethod: str('payoutMethod'), payoutAccount: str('payoutAccount') };
    }
    if (role === 'TECHNICIAN') {
      const skills = f.getAll('skills');
      if (!skills.length) return setError('Pick at least one skill so we can match you to jobs.');
      body.technician = {
        skills,
        experienceYears: Number(f.get('experienceYears') || 0),
        certification: str('certification'),
        serviceArea: str('serviceArea'),
      };
    }
    setBusy(true);
    setError(null);
    try {
      const user = await signUp(body);
      router.replace(user.role === 'GARAGE_OWNER' ? '/owner/garages/new' : homeFor(user.role));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="text-4xl">Create your account</h1>
      <p className="mt-2 text-ink-2">
        Already have one?{' '}
        <Link href="/login" className="font-semibold text-park underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">What brings you here?</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {ROLES.map((r) => (
              <label
                key={r.value}
                className={cn(
                  'flex cursor-pointer flex-col gap-1 rounded-[var(--radius-md)] border bg-surface p-3',
                  role === r.value ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink-2',
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={r.value}
                  checked={role === r.value}
                  onChange={() => setRole(r.value)}
                  className="sr-only"
                />
                <r.icon className="size-5" aria-hidden />
                <span className="font-semibold">{r.title}</span>
                <span className="text-sm leading-snug text-ink-2">{r.body}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Full name">{(p) => <Input {...p} name="fullName" autoComplete="name" required minLength={2} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email">{(p) => <Input {...p} name="email" type="email" autoComplete="email" required />}</Field>
          <Field label="Mobile number" hint={role === 'DRIVER' ? 'Optional' : undefined}>
            {(p) => <Input {...p} name="phone" type="tel" placeholder="01XXXXXXXXX" required={role !== 'DRIVER'} />}
          </Field>
        </div>
        <Field label="Password" hint="At least 8 characters with a letter and a number.">
          {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" required minLength={8} />}
        </Field>

        {role === 'GARAGE_OWNER' ? (
          <div className="space-y-4 border-t border-line pt-5">
            <Field label="Business name" hint="Optional">{(p) => <Input {...p} name="businessName" />}</Field>
            <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
              <Field label="Get paid by">
                {(p) => (
                  <Select {...p} name="payoutMethod" defaultValue="BKASH">
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="BANK">Bank</option>
                  </Select>
                )}
              </Field>
              <Field label="Account number" hint="You can add this later.">
                {(p) => <Input {...p} name="payoutAccount" />}
              </Field>
            </div>
          </div>
        ) : null}

        {role === 'TECHNICIAN' ? (
          <div className="space-y-4 border-t border-line pt-5">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Skills</legend>
              <div className="grid grid-cols-2 gap-2">
                {SKILLS.map(([v, l]) => (
                  <Checkbox key={v} name="skills" value={v} label={l} />
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Years of experience">
                {(p) => <Input {...p} name="experienceYears" type="number" min={0} max={60} defaultValue={1} required />}
              </Field>
              <Field label="Area you cover">{(p) => <Input {...p} name="serviceArea" placeholder="Dhaka North" />}</Field>
            </div>
            <Field label="Certification" hint="An admin checks this before you can take jobs.">
              {(p) => <Input {...p} name="certification" />}
            </Field>
          </div>
        ) : null}

        <FormError message={error} />
        <Button size="lg" loading={busy}>
          Create account
        </Button>
      </form>
    </>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
