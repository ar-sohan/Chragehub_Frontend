'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';

import { DayBoard } from '@/components/garage/day-board';
import { GarageForm, type GarageInput } from '@/components/owner/garage-form';
import { BayPlate, BaySpec } from '@/components/ui/bay-plate';
import { Button, ButtonLink } from '@/components/ui/button';
import { Table, Tabs, Td, Th } from '@/components/ui/data';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { bdt, CONNECTOR_OPTIONS, dhakaDate } from '@/lib/format';
import type { Availability, Bay, Garage } from '@/lib/types';

type Tab = 'bays' | 'details' | 'today';

function OwnerGaragePage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const tab = (params.get('tab') as Tab) ?? 'bays';
  const [bayDialog, setBayDialog] = useState<Bay | 'new' | null>(null);

  const q = useQuery({ queryKey: ['owner-garage', id], queryFn: () => api.get<Garage>(`/owner/garages/${id}`) });
  const g = q.data;
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['owner-garage', id] });
    void qc.invalidateQueries({ queryKey: ['owner-garages'] });
  };

  const today = useQuery({
    queryKey: ['availability', id, dhakaDate()],
    queryFn: () => api.get<Availability>(`/garages/${id}/availability`, { date: dhakaDate() }),
    enabled: g?.status === 'ACTIVE' && tab === 'today',
  });

  const save = useMutation({
    mutationFn: (input: GarageInput) => api.patch<Garage>(`/owner/garages/${id}`, input),
    onSuccess: () => {
      toast('Garage details saved');
      refresh();
    },
  });
  const submit = useMutation({
    mutationFn: () => api.post<Garage>(`/owner/garages/${id}/submit`),
    onSuccess: () => {
      toast('Sent for review. We will notify you.');
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/owner/garages/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner-garages'] });
      router.push('/owner/garages');
    },
  });

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!g) return null;

  const setTab = (t: Tab) => router.replace(`/owner/garages/${id}?tab=${t}`, { scroll: false });

  return (
    <>
      <Link href="/owner/garages" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4" /> Garages
      </Link>
      <PageHeader
        title={g.name}
        description={`${g.addressLine}, ${g.area}`}
        actions={
          <>
            <StatusTag status={g.status} className="h-8 px-3 text-sm" />
            {g.status === 'ACTIVE' ? (
              <ButtonLink href={`/garages/${g.id}`} variant="secondary" size="sm">
                View public page
              </ButtonLink>
            ) : null}
          </>
        }
      />

      <StatusBanner garage={g} onSubmit={() => submit.mutate()} busy={submit.isPending} error={submit.error ? errorText(submit.error) : null} />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'bays', label: `Bays (${g.bays.length})` },
          { value: 'details', label: 'Details and hours' },
          ...(g.status === 'ACTIVE' ? [{ value: 'today' as Tab, label: 'Today' }] : []),
        ]}
      />

      {tab === 'bays' ? (
        <>
          {params.get('new') && !g.bays.length ? (
            <p className="mb-4 text-ink-2">Saved. Now add each space you want to rent out: a parking spot, or a spot with a charger.</p>
          ) : null}
          {g.bays.length ? (
            <Table className="mb-4">
              <thead>
                <tr>
                  <Th>Bay</Th>
                  <Th>What it is</Th>
                  <Th className="text-right">Per hour</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {g.bays.map((b) => (
                  <tr key={b.id}>
                    <Td>
                      <BayPlate bay={b} size="sm" />
                    </Td>
                    <Td>
                      <BaySpec bay={b} className="text-ink" />
                      {b.notes ? <span className="block text-xs text-ink-3">{b.notes}</span> : null}
                    </Td>
                    <Td className="num text-right font-semibold">{bdt(b.pricePerHour)}</Td>
                    <Td>
                      <StatusTag status={b.status} />
                    </Td>
                    <Td className="text-right">
                      <Button variant="quiet" size="sm" onClick={() => setBayDialog(b)}>
                        Edit
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="No bays yet" body="Each bay is one space a driver can book. Label it the way it's painted on the floor." />
          )}
          <Button variant="secondary" className="mt-4" icon={<Plus className="size-4" />} onClick={() => setBayDialog('new')}>
            Add a bay
          </Button>
        </>
      ) : null}

      {tab === 'details' ? (
        <div className="max-w-3xl space-y-8">
          <GarageForm garage={g} submitLabel="Save changes" busy={save.isPending} error={save.error ? errorText(save.error) : null} onSubmit={(i) => save.mutate(i)} />
          {g.status !== 'ACTIVE' ? (
            <div className="border-t border-line pt-6">
              <h2 className="text-xl">Delete this listing</h2>
              <p className="mb-3 text-sm text-ink-2">Only possible while nobody has booked it.</p>
              <FormError message={remove.error ? errorText(remove.error) : null} />
              <Button variant="danger" loading={remove.isPending} onClick={() => confirm('Delete this garage and its bays?') && remove.mutate()}>
                Delete garage
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'today' ? (
        today.data ? (
          <DayBoard availability={today.data} selection={null} onSelect={() => undefined} nowMinute={(new Date().getUTCHours() * 60 + new Date().getUTCMinutes() + 360) % 1440} />
        ) : (
          <Skeleton className="h-56" />
        )
      ) : null}

      <BayDialog garageId={id} bay={bayDialog} onClose={() => setBayDialog(null)} onSaved={refresh} />
    </>
  );
}

function StatusBanner({ garage, onSubmit, busy, error }: { garage: Garage; onSubmit: () => void; busy: boolean; error: string | null }) {
  if (garage.status === 'ACTIVE') return null;
  const tone =
    garage.status === 'REJECTED' || garage.status === 'SUSPENDED' ? 'border-fault/40 bg-fault-soft' : 'border-mark/60 bg-mark-soft';
  return (
    <div className={`mb-6 rounded-[var(--radius-lg)] border px-5 py-4 ${tone}`}>
      {garage.status === 'PENDING_REVIEW' ? (
        <p>An admin is reviewing this listing. You&apos;ll get a notification and an email when it goes live.</p>
      ) : garage.status === 'SUSPENDED' ? (
        <p>
          <strong>Suspended:</strong> {garage.reviewNote} Contact support to reinstate it.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            {garage.status === 'REJECTED' ? (
              <>
                <strong>Changes needed:</strong> {garage.reviewNote} Fix it, then send it again.
              </>
            ) : garage.bays.length ? (
              'Not visible to drivers yet. Send it for review when the details and bays look right.'
            ) : (
              'Add at least one bay, then send it for review.'
            )}
          </p>
          <Button onClick={onSubmit} loading={busy} disabled={!garage.bays.length}>
            Send for review
          </Button>
        </div>
      )}
      {error ? <p className="mt-2 text-sm text-fault">{error}</p> : null}
    </div>
  );
}

function BayDialog({ garageId, bay, onClose, onSaved }: { garageId: string; bay: Bay | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const existing = bay && bay !== 'new' ? bay : null;
  const [kind, setKind] = useState<'PARKING' | 'CHARGING'>(existing?.kind ?? 'CHARGING');
  const [lastBay, setLastBay] = useState(bay);
  if (bay !== lastBay) {
    setLastBay(bay);
    setKind(existing?.kind ?? 'CHARGING');
  }
  const toast = useToast();
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      existing ? api.patch(`/owner/bays/${existing.id}`, body) : api.post(`/owner/garages/${garageId}/bays`, body),
    onSuccess: () => {
      toast(existing ? 'Bay updated' : 'Bay added');
      onSaved();
      onClose();
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/owner/bays/${existing!.id}`),
    onSuccess: () => {
      toast('Bay removed');
      onSaved();
      onClose();
    },
  });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      label: String(f.get('label')).trim(),
      kind,
      pricePerHour: Number(f.get('pricePerHour')),
      notes: String(f.get('notes') ?? '').trim() || undefined,
    };
    if (kind === 'CHARGING') {
      body.connector = f.get('connector');
      body.powerKw = Number(f.get('powerKw'));
    }
    if (existing && existing.status !== 'OUT_OF_SERVICE') body.status = f.get('status');
    save.mutate(body);
  };

  return (
    <Dialog open={bay !== null} onClose={onClose} title={existing ? `Edit bay ${existing.label}` : 'Add a bay'}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Label" hint="As painted on the floor.">
            {(p) => <Input {...p} name="label" defaultValue={existing?.label} required maxLength={30} placeholder="C1" />}
          </Field>
          <Field label="Price per hour (৳)">
            {(p) => <Input {...p} name="pricePerHour" type="number" min={10} step={5} defaultValue={existing?.pricePerHour ?? 150} required />}
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Type</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['CHARGING', 'PARKING'] as const).map((k) => (
              <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border px-3 py-2.5 ${kind === k ? 'border-ink ring-1 ring-ink' : 'border-line-strong'}`}>
                <input type="radio" name="kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
                <BayPlate bay={{ label: k === 'CHARGING' ? 'EV' : 'P', kind: k }} size="sm" />
                <span className="font-semibold">{k === 'CHARGING' ? 'With charger' : 'Parking only'}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {kind === 'CHARGING' ? (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Connector">
              {(p) => (
                <Select {...p} name="connector" defaultValue={existing?.connector ?? 'TYPE2'}>
                  {CONNECTOR_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Power (kW)">
              {(p) => <Input {...p} name="powerKw" type="number" min={1} max={400} step={0.1} defaultValue={existing?.powerKw ?? 22} required />}
            </Field>
          </div>
        ) : null}
        <Field label="Note for drivers" hint="Optional, e.g. 'Cable is 5 m, park nose in'.">
          {(p) => <Textarea {...p} name="notes" defaultValue={existing?.notes ?? ''} maxLength={300} className="min-h-16" />}
        </Field>
        {existing ? (
          existing.status === 'OUT_OF_SERVICE' ? (
            <p className="text-sm text-fault">Out of service while a repair is open. It comes back on its own once fixed.</p>
          ) : (
            <Field label="Taking bookings">
              {(p) => (
                <Select {...p} name="status" defaultValue={existing.status}>
                  <option value="ACTIVE">Yes</option>
                  <option value="DISABLED">No, switched off</option>
                </Select>
              )}
            </Field>
          )
        ) : null}
        <FormError message={save.error ? errorText(save.error) : remove.error ? errorText(remove.error) : null} />
        <div className="flex items-center gap-2">
          <Button loading={save.isPending}>{existing ? 'Save bay' : 'Add bay'}</Button>
          {existing ? (
            <Button type="button" variant="quiet" className="ml-auto text-fault" loading={remove.isPending} onClick={() => remove.mutate()}>
              Remove bay
            </Button>
          ) : null}
        </div>
      </form>
    </Dialog>
  );
}

export default function Page() {
  return (
    <Suspense>
      <OwnerGaragePage />
    </Suspense>
  );
}
