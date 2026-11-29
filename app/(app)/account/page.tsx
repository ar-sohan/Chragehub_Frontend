'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox, Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { PageHeader, Panel } from '@/components/ui/layout';
import { useToast } from '@/components/ui/overlay';
import { StatusTag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { formData } from '@/lib/forms';
import { useSession } from '@/lib/session';
import type { User } from '@/lib/types';

const SKILLS: Array<[string, string]> = [
  ['AC_CHARGERS', 'AC chargers'],
  ['DC_FAST_CHARGERS', 'DC fast chargers'],
  ['ELECTRICAL', 'Electrical'],
  ['NETWORKING', 'Networking'],
  ['CIVIL', 'Civil works'],
  ['SAFETY_INSPECTION', 'Safety inspection'],
];

function useSave(path: string, label: string) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (body: unknown) => api.patch<User>(path, body),
    onSuccess: (user) => {
      if (user) qc.setQueryData(['me'], user);
      toast(label);
    },
  });
}

export default function AccountPage() {
  const { user } = useSession();
  if (!user) return null;
  return (
    <>
      <PageHeader title="Your account" description={user.email} actions={<StatusTag status={user.status} />} />
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm user={user} />
        {user.role === 'GARAGE_OWNER' ? <PayoutForm user={user} /> : null}
        {user.role === 'TECHNICIAN' ? <TechnicianForm user={user} /> : null}
        <PasswordForm />
        <Sessions />
      </div>
    </>
  );
}

function ProfileForm({ user }: { user: User }) {
  const save = useSave('/users/me', 'Profile saved');
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = formData(e.currentTarget);
    save.mutate({ fullName: v.fullName, phone: v.phone || undefined });
  };
  return (
    <Panel title="Profile">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name">{(p) => <Input {...p} name="fullName" defaultValue={user.fullName} required />}</Field>
        <Field label="Mobile number" hint="Garages and technicians use it to reach you about a booking or job.">
          {(p) => <Input {...p} name="phone" type="tel" defaultValue={user.phone ?? ''} placeholder="01XXXXXXXXX" />}
        </Field>
        <FormError message={save.error ? errorText(save.error) : null} />
        <Button loading={save.isPending}>Save profile</Button>
      </form>
    </Panel>
  );
}

function PayoutForm({ user }: { user: User }) {
  const save = useSave('/users/me/owner-profile', 'Payout details saved');
  const p = user.ownerProfile;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = formData(e.currentTarget);
    save.mutate({
      businessName: v.businessName || undefined,
      payoutMethod: v.payoutMethod || undefined,
      payoutAccount: v.payoutAccount || undefined,
    });
  };
  return (
    <Panel title="Business and payouts">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Business name" hint="Optional. Shown on payout records.">
          {(f) => <Input {...f} name="businessName" defaultValue={p?.businessName ?? ''} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <Field label="Paid to">
            {(f) => (
              <Select {...f} name="payoutMethod" defaultValue={p?.payoutMethod ?? 'BKASH'}>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="BANK">Bank account</option>
              </Select>
            )}
          </Field>
          <Field label="Account number">
            {(f) => <Input {...f} name="payoutAccount" defaultValue={p?.payoutAccount ?? ''} required />}
          </Field>
        </div>
        <FormError message={save.error ? errorText(save.error) : null} />
        <Button loading={save.isPending}>Save payout details</Button>
      </form>
    </Panel>
  );
}

function TechnicianForm({ user }: { user: User }) {
  const save = useSave('/users/me/technician-profile', 'Technician profile saved');
  const t = user.technicianProfile;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    save.mutate({
      skills: form.getAll('skills'),
      experienceYears: Number(form.get('experienceYears')),
      certification: (form.get('certification') as string) || undefined,
      serviceArea: (form.get('serviceArea') as string) || undefined,
      bio: (form.get('bio') as string) || undefined,
    });
  };
  return (
    <Panel title="Technician profile">
      <form onSubmit={submit} className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Skills</legend>
          <div className="grid grid-cols-2 gap-2">
            {SKILLS.map(([value, label]) => (
              <Checkbox key={value} name="skills" value={value} label={label} defaultChecked={t?.skills.includes(value)} />
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Years of experience">
            {(f) => <Input {...f} name="experienceYears" type="number" min={0} max={60} defaultValue={t?.experienceYears ?? 0} />}
          </Field>
          <Field label="Area you cover">
            {(f) => <Input {...f} name="serviceArea" defaultValue={t?.serviceArea ?? ''} placeholder="Dhaka North" />}
          </Field>
        </div>
        <Field label="Certification">
          {(f) => <Input {...f} name="certification" defaultValue={t?.certification ?? ''} />}
        </Field>
        <Field label="About your work">{(f) => <Textarea {...f} name="bio" defaultValue={t?.bio ?? ''} />}</Field>
        <FormError message={save.error ? errorText(save.error) : null} />
        <Button loading={save.isPending}>Save technician profile</Button>
      </form>
    </Panel>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [key, setKey] = useState(0);
  const save = useMutation({
    mutationFn: (body: unknown) => api.patch('/users/me/password', body),
    onSuccess: () => {
      toast('Password changed');
      setKey((k) => k + 1);
    },
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    save.mutate(formData(e.currentTarget));
  };
  return (
    <Panel title="Password">
      <form key={key} onSubmit={submit} className="space-y-4">
        <Field label="Current password">
          {(f) => <Input {...f} name="currentPassword" type="password" autoComplete="current-password" required />}
        </Field>
        <Field label="New password" hint="At least 8 characters with a letter and a number.">
          {(f) => <Input {...f} name="newPassword" type="password" autoComplete="new-password" required minLength={8} />}
        </Field>
        <FormError message={save.error ? errorText(save.error) : null} />
        <Button variant="secondary" loading={save.isPending}>
          Change password
        </Button>
      </form>
    </Panel>
  );
}

function Sessions() {
  const { signOut } = useSession();
  const all = useMutation({ mutationFn: () => api.post('/auth/logout-all'), onSuccess: () => void signOut() });
  return (
    <Panel title="Devices">
      <p className="mb-4 text-ink-2">Lost a phone or used a shared computer? Sign out everywhere, including here.</p>
      <Button variant="danger" onClick={() => all.mutate()} loading={all.isPending}>
        Sign out on all devices
      </Button>
    </Panel>
  );
}
