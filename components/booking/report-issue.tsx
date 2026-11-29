'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog } from '@/components/ui/overlay';
import { api, errorText } from '@/lib/api';
import { formData } from '@/lib/forms';
import type { Booking, Ticket } from '@/lib/types';

export const CATEGORIES: Array<[string, string]> = [
  ['CHARGER', 'Charger'],
  ['ELECTRICAL', 'Electrical'],
  ['PARKING_SPACE', 'Parking space'],
  ['NETWORK', 'Payment or network'],
  ['SAFETY', 'Safety'],
  ['OTHER', 'Something else'],
];

export const SEVERITIES: Array<[string, string]> = [
  ['LOW', 'Minor, still usable'],
  ['MEDIUM', 'Works badly'],
  ['HIGH', "Doesn't work"],
  ['CRITICAL', 'Dangerous (sparks, smoke, exposed wires)'],
];

/** Drivers report a fault on the bay they booked; the owner and admins are told at once. */
export function ReportIssueDialog({ open, onClose, booking }: { open: boolean; onClose: () => void; booking: Booking }) {
  const qc = useQueryClient();
  const router = useRouter();
  const report = useMutation({
    mutationFn: (v: Record<string, string>) =>
      api.post<Ticket>('/maintenance/tickets', {
        garageId: booking.garageId,
        bayId: booking.bayId,
        type: 'FAULT',
        category: v.category,
        severity: v.severity,
        title: v.title,
        description: v.description,
      }),
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ['tickets'] });
      onClose();
      router.push(`/tickets/${t.id}`);
    },
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    report.mutate(formData(e.currentTarget));
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Report a problem with bay ${booking.bay.label}`}
      description="The garage owner and our maintenance team see this straight away."
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What's affected">
            {(p) => (
              <Select {...p} name="category" defaultValue={booking.bay.kind === 'CHARGING' ? 'CHARGER' : 'PARKING_SPACE'}>
                {CATEGORIES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="How bad is it">
            {(p) => (
              <Select {...p} name="severity" defaultValue="MEDIUM">
                {SEVERITIES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="In a few words">{(p) => <Input {...p} name="title" required minLength={5} maxLength={140} placeholder="Charger stops after 2 minutes" />}</Field>
        <Field label="What happened">
          {(p) => <Textarea {...p} name="description" required minLength={10} placeholder="What you saw, when, any error on the screen" />}
        </Field>
        <FormError message={report.error ? errorText(report.error) : null} />
        <Button loading={report.isPending}>Send report</Button>
      </form>
    </Dialog>
  );
}
