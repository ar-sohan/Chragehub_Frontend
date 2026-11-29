'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { CATEGORIES, SEVERITIES } from '@/components/booking/report-issue';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog } from '@/components/ui/overlay';
import { api, errorText } from '@/lib/api';
import type { Garage, Ticket } from '@/lib/types';

const TYPES: Array<[Ticket['type'], string, string]> = [
  ['FAULT', 'Something is broken', 'A technician fixes it. Severe faults take the bay offline.'],
  ['UPGRADE', 'Upgrade a facility', 'e.g. a faster charger, better lighting, new markings.'],
  ['INSPECTION', 'Safety inspection', 'A technician checks the bays and records a checklist.'],
];

/** Owners raise faults, upgrades and inspections for their own garages. */
export function NewTicketDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const router = useRouter();
  const garages = useQuery({ queryKey: ['owner-garages'], queryFn: () => api.get<Garage[]>('/owner/garages'), enabled: open });
  const [garageId, setGarageId] = useState('');
  const [type, setType] = useState<Ticket['type']>('FAULT');
  const garage = garages.data?.find((g) => g.id === (garageId || garages.data?.[0]?.id));

  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<Ticket>('/maintenance/tickets', body),
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ['tickets'] });
      onClose();
      router.push(`/tickets/${t.id}`);
    },
  });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? '').trim() || undefined;
    create.mutate({
      garageId: garage?.id,
      bayId: s('bayId'),
      type,
      category: s('category'),
      severity: type === 'FAULT' ? s('severity') : 'LOW',
      title: s('title'),
      description: s('description'),
      takeBayOffline: f.get('takeBayOffline') === 'on' || undefined,
    });
  };

  return (
    <Dialog open={open} onClose={onClose} title="Request maintenance">
      <form onSubmit={submit} className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">What do you need?</legend>
          {TYPES.map(([v, label, hint]) => (
            <label key={v} className={`flex cursor-pointer gap-3 rounded-[var(--radius-md)] border px-3 py-2.5 ${type === v ? 'border-ink ring-1 ring-ink' : 'border-line-strong'}`}>
              <input type="radio" name="type" checked={type === v} onChange={() => setType(v)} className="mt-1 accent-[var(--color-ink)]" />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-ink-2">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Garage">
            {(p) => (
              <Select {...p} value={garage?.id ?? ''} onChange={(e) => setGarageId(e.target.value)} required>
                {garages.data?.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Bay">
            {(p) => (
              <Select {...p} name="bayId" defaultValue="">
                <option value="">Whole garage</option>
                {garage?.bays.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Area">
            {(p) => (
              <Select {...p} name="category" defaultValue="CHARGER">
                {CATEGORIES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {type === 'FAULT' ? (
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
          ) : null}
        </div>
        <Field label="Summary">{(p) => <Input {...p} name="title" required minLength={5} maxLength={140} />}</Field>
        <Field label="Details for the technician">{(p) => <Textarea {...p} name="description" required minLength={10} />}</Field>
        {type === 'FAULT' ? (
          <Checkbox
            name="takeBayOffline"
            label="Stop bookings on this bay until it's fixed (automatic for serious faults)"
          />
        ) : null}
        <FormError message={create.error ? errorText(create.error) : null} />
        <Button loading={create.isPending}>Send request</Button>
      </form>
    </Dialog>
  );
}
