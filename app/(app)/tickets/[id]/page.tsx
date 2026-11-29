'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Navigation, Plus, Trash2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { TYPE_NAME } from '@/components/maintenance/ticket-list';
import { BayPlate, BaySpec } from '@/components/ui/bay-plate';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { ErrorState, Facts, Panel, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag, Tag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { cn } from '@/lib/cn';
import { bdt, formatDateTime } from '@/lib/format';
import { formData } from '@/lib/forms';
import { useSession } from '@/lib/session';
import type { Paginated, Ticket, User } from '@/lib/types';

const EVENT_TEXT: Record<string, string> = {
  CREATED: 'Reported',
  ASSIGNED: 'Assigned',
  NOTE: 'Note',
  BAY_OFFLINE: 'Bay taken offline',
  BAY_ONLINE: 'Bay back in service',
  BOOKING_MOVED: 'Booking moved to another bay',
  BOOKING_CANCELLED: 'Booking cancelled and refunded',
};
const STATUS_TEXT: Record<string, string> = {
  OPEN: 'Back on the job board',
  ASSIGNED: 'Technician assigned',
  IN_PROGRESS: 'Work started',
  ON_HOLD: 'Put on hold',
  RESOLVED: 'Marked as fixed',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};

const INSPECTION_ITEMS = [
  'Earth leakage breaker trips on test',
  'Cables and connectors undamaged',
  'Emergency stop works',
  'Bay markings and signage visible',
  'Fire extinguisher present and in date',
];

export default function TicketPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<null | 'resolve' | 'hold' | 'reopen' | 'assign' | 'cancel'>(null);

  const q = useQuery({ queryKey: ['ticket', id], queryFn: () => api.get<Ticket>(`/maintenance/tickets/${id}`) });
  const t = q.data;

  const act = useMutation({
    mutationFn: ({ action, body }: { action: string; body?: unknown }) => api.post<Ticket>(`/maintenance/tickets/${id}/${action}`, body ?? {}),
    onSuccess: (next, { action }) => {
      qc.setQueryData(['ticket', id], next);
      void qc.invalidateQueries({ queryKey: ['tickets'] });
      void qc.invalidateQueries({ queryKey: ['board'] });
      setDialog(null);
      const done: Record<string, string> = {
        claim: 'Job is yours',
        start: 'Work started',
        hold: 'Put on hold',
        resolve: 'Marked as fixed',
        release: 'Released to the board',
        close: 'Closed',
        reopen: 'Reopened',
        assign: 'Technician assigned',
        cancel: 'Cancelled',
        notes: 'Note added',
      };
      toast(done[action] ?? 'Saved');
      if (action === 'release') router.push('/tech');
    },
  });
  const run = (action: string, body?: unknown) => act.mutate({ action, body });

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  if (!t || !user) return null;

  const isTech = user.role === 'TECHNICIAN';
  const mine = t.technicianId === user.id;
  const manages = user.role === 'ADMIN' || (user.role === 'GARAGE_OWNER' && t.garage.ownerId === user.id);
  const active = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(t.status);
  const err = act.error ? errorText(act.error) : null;

  const buttons: React.ReactNode[] = [];
  if (isTech && t.status === 'OPEN') {
    buttons.push(<Button key="claim" onClick={() => run('claim')} loading={act.isPending}>Take this job</Button>);
  }
  if (isTech && mine && t.status === 'ASSIGNED') {
    buttons.push(<Button key="start" onClick={() => run('start')} loading={act.isPending}>Start work</Button>);
    buttons.push(<Button key="release" variant="quiet" onClick={() => run('release', {})}>Give it back</Button>);
  }
  if (isTech && mine && t.status === 'ON_HOLD') {
    buttons.push(<Button key="resume" onClick={() => run('start')} loading={act.isPending}>Resume work</Button>);
  }
  if (isTech && mine && ['IN_PROGRESS', 'ON_HOLD'].includes(t.status)) {
    buttons.push(<Button key="resolve" variant="charge" onClick={() => setDialog('resolve')}>Mark as fixed</Button>);
    if (t.status === 'IN_PROGRESS') {
      buttons.push(<Button key="hold" variant="secondary" onClick={() => setDialog('hold')}>Put on hold</Button>);
    }
  }
  if (manages && t.status === 'RESOLVED') {
    buttons.push(<Button key="close" variant="charge" onClick={() => run('close')} loading={act.isPending}>Confirm it&apos;s fixed</Button>);
    buttons.push(<Button key="reopen" variant="secondary" onClick={() => setDialog('reopen')}>Still broken</Button>);
  }
  if (user.role === 'ADMIN' && ['OPEN', 'ASSIGNED'].includes(t.status)) {
    buttons.push(<Button key="assign" variant="secondary" onClick={() => setDialog('assign')}>{t.technician ? 'Reassign' : 'Assign technician'}</Button>);
  }
  if ((manages || t.reportedById === user.id) && ['OPEN', 'ASSIGNED'].includes(t.status)) {
    buttons.push(<Button key="cancel" variant="quiet" className="text-fault" onClick={() => setDialog('cancel')}>Cancel request</Button>);
  }

  return (
    <>
      <button onClick={() => router.back()} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4" /> Back
      </button>
      <header className="mb-6">
        <div className="mb-2 flex flex-wrap gap-1.5">
          <Tag tone="neutral">{TYPE_NAME[t.type]}</Tag>
          <StatusTag status={t.severity} />
          <StatusTag status={t.status} />
          {t.takesBayOffline && active ? <Tag tone="fault">Bay offline</Tag> : null}
        </div>
        <h1 className="text-3xl leading-tight">{t.title}</h1>
        <p className="text-ink-2">
          {t.reference}, {t.garage.name}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {buttons.length ? (
            <div className="space-y-3 rounded-[var(--radius-lg)] border-2 border-ink bg-surface p-4">
              <div className="flex flex-wrap gap-2">{buttons}</div>
              <FormError message={err} />
            </div>
          ) : null}

          <Panel title="What was reported">
            <p className="whitespace-pre-line">{t.description}</p>
            <p className="mt-3 text-sm text-ink-3">
              By {t.reportedBy.fullName} ({t.reporterRole === 'GARAGE_OWNER' ? 'garage owner' : t.reporterRole.toLowerCase()}), {formatDateTime(t.createdAt)}
            </p>
          </Panel>

          {t.resolutionNote ? (
            <Panel title="What was done">
              <p className="whitespace-pre-line">{t.resolutionNote}</p>
              {t.partsUsed.length ? (
                <ul className="mt-3 text-sm">
                  {t.partsUsed.map((p, i) => (
                    <li key={i} className="num">
                      {p.quantity} × {p.name}
                      {p.unitCost ? `, ${bdt(p.unitCost)} each` : ''}
                    </li>
                  ))}
                </ul>
              ) : null}
              {t.laborHours ? <p className="mt-2 text-sm text-ink-2">{t.laborHours} hours of work</p> : null}
              {t.checklist?.length ? (
                <ul className="mt-3 space-y-1 text-sm">
                  {t.checklist.map((c, i) => (
                    <li key={i} className={c.ok ? 'text-charge' : 'text-fault'}>
                      {c.ok ? 'Pass' : 'Fail'}: {c.item}
                      {c.note ? ` (${c.note})` : ''}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Panel>
          ) : null}

          <Panel title="Timeline">
            <ol className="relative space-y-4 border-l-2 border-line pl-5">
              {t.events?.map((e) => (
                <li key={e.id} className="relative">
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-surface',
                      e.kind === 'BAY_OFFLINE' || e.kind === 'BOOKING_CANCELLED' ? 'bg-fault' : e.kind === 'BAY_ONLINE' ? 'bg-charge' : 'bg-ink-3',
                    )}
                  />
                  <p className="font-semibold">{e.kind === 'STATUS' && e.toStatus ? STATUS_TEXT[e.toStatus] : EVENT_TEXT[e.kind]}</p>
                  {e.note && e.kind !== 'CREATED' ? <p className="text-ink-2">{e.note}</p> : null}
                  <p className="text-xs text-ink-3">
                    {e.actor ? `${e.actor.fullName}, ` : ''}
                    {formatDateTime(e.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
            <NoteForm onAdd={(note) => run('notes', { note })} busy={act.isPending} />
          </Panel>
        </div>

        <aside className="space-y-4">
          {t.bay ? (
            <Panel>
              <div className="flex items-center gap-3">
                <BayPlate bay={t.bay} size="lg" />
                <BaySpec bay={t.bay} />
              </div>
            </Panel>
          ) : null}
          <Panel>
            <Facts
              items={[
                ['Garage', t.garage.name],
                ['Address', t.garage.addressLine],
                ...(t.garage.contactPhone ? [['Phone', t.garage.contactPhone] as [string, string]] : []),
                ['Technician', t.technician ? `${t.technician.fullName}${t.technician.phone ? `, ${t.technician.phone}` : ''}` : 'Not assigned yet'],
              ]}
            />
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${t.garage.latitude},${t.garage.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-park hover:underline"
            >
              <Navigation className="size-4" /> Directions
            </a>
          </Panel>
        </aside>
      </div>

      <ResolveDialog open={dialog === 'resolve'} ticket={t} onClose={() => setDialog(null)} onSubmit={(body) => run('resolve', body)} busy={act.isPending} error={err} />
      <NoteDialog
        open={dialog === 'hold' || dialog === 'reopen' || dialog === 'cancel'}
        title={dialog === 'hold' ? 'Put the job on hold' : dialog === 'reopen' ? 'What is still wrong?' : 'Cancel this request'}
        label={dialog === 'hold' ? 'Why (e.g. waiting for a part)' : dialog === 'reopen' ? 'Tell the technician' : 'Reason (optional)'}
        required={dialog !== 'cancel'}
        onClose={() => setDialog(null)}
        onSubmit={(note) => run(dialog === 'cancel' ? 'cancel' : dialog!, note ? { note } : {})}
        busy={act.isPending}
        error={err}
      />
      {user.role === 'ADMIN' ? (
        <AssignDialog open={dialog === 'assign'} onClose={() => setDialog(null)} onSubmit={(body) => run('assign', body)} busy={act.isPending} error={err} />
      ) : null}
    </>
  );
}

function NoteForm({ onAdd, busy }: { onAdd: (note: string) => void; busy: boolean }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="mt-5 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim().length < 2) return;
        onAdd(value.trim());
        setValue('');
      }}
    >
      <label className="sr-only" htmlFor="note">
        Add a note
      </label>
      <Input id="note" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Add a note for everyone on this job" className="flex-1" />
      <Button variant="secondary" loading={busy}>
        Add note
      </Button>
    </form>
  );
}

function NoteDialog(props: {
  open: boolean;
  title: string;
  label: string;
  required: boolean;
  onClose: () => void;
  onSubmit: (note: string) => void;
  busy: boolean;
  error: string | null;
}) {
  return (
    <Dialog open={props.open} onClose={props.onClose} title={props.title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmit(formData(e.currentTarget).note);
        }}
        className="space-y-4"
      >
        <Field label={props.label}>{(p) => <Textarea {...p} name="note" required={props.required} minLength={props.required ? 2 : undefined} />}</Field>
        <FormError message={props.error} />
        <Button loading={props.busy}>Save</Button>
      </form>
    </Dialog>
  );
}

function ResolveDialog({
  open,
  ticket,
  onClose,
  onSubmit,
  busy,
  error,
}: {
  open: boolean;
  ticket: Ticket;
  onClose: () => void;
  onSubmit: (body: unknown) => void;
  busy: boolean;
  error: string | null;
}) {
  const [parts, setParts] = useState<Array<{ name: string; quantity: number; unitCost?: number }>>([]);
  const inspection = ticket.type === 'INSPECTION';

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSubmit({
      resolutionNote: String(f.get('resolutionNote')).trim(),
      laborHours: f.get('laborHours') ? Number(f.get('laborHours')) : undefined,
      partsUsed: parts.filter((p) => p.name.trim()),
      checklist: inspection
        ? INSPECTION_ITEMS.map((item, i) => ({ item, ok: f.get(`check-${i}`) === 'pass', note: String(f.get(`checknote-${i}`) ?? '') || undefined }))
        : undefined,
    });
  };

  return (
    <Dialog open={open} onClose={onClose} title="Mark as fixed" description={ticket.takesBayOffline ? 'The bay goes back into service as soon as you save.' : undefined}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="What you did">
          {(p) => <Textarea {...p} name="resolutionNote" required minLength={10} placeholder="Replaced the contactor, tested under load for 20 minutes" />}
        </Field>
        <Field label="Hours of work">{(p) => <Input {...p} name="laborHours" type="number" min={0} step={0.5} className="w-32" />}</Field>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Parts used</legend>
          <div className="space-y-2">
            {parts.map((p, i) => (
              <div key={i} className="flex gap-2">
                <Input aria-label="Part" placeholder="Part" value={p.name} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className="flex-1" />
                <Input aria-label="Quantity" type="number" min={1} value={p.quantity} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)))} className="w-20" />
                <Input aria-label="Unit cost" type="number" min={0} placeholder="৳ each" value={p.unitCost ?? ''} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, unitCost: e.target.value ? Number(e.target.value) : undefined } : x)))} className="w-28" />
                <button type="button" aria-label="Remove part" onClick={() => setParts(parts.filter((_, j) => j !== i))} className="px-2 text-ink-3 hover:text-fault">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <Button type="button" variant="quiet" size="sm" className="mt-1" icon={<Plus className="size-4" />} onClick={() => setParts([...parts, { name: '', quantity: 1 }])}>
            Add part
          </Button>
        </fieldset>
        {inspection ? (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">Checklist</legend>
            {INSPECTION_ITEMS.map((item, i) => (
              <div key={item} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
                <span>{item}</span>
                <Select name={`check-${i}`} defaultValue="pass" className="h-8 w-24 text-sm" aria-label={item}>
                  <option value="pass">Pass</option>
                  <option value="fail">Fail</option>
                </Select>
                <Input name={`checknote-${i}`} placeholder="Note (optional)" className="col-span-2 h-8 text-sm" />
              </div>
            ))}
          </fieldset>
        ) : null}
        <FormError message={error} />
        <Button variant="charge" loading={busy}>
          Mark as fixed
        </Button>
      </form>
    </Dialog>
  );
}

function AssignDialog({ open, onClose, onSubmit, busy, error }: { open: boolean; onClose: () => void; onSubmit: (body: unknown) => void; busy: boolean; error: string | null }) {
  const techs = useQuery({
    queryKey: ['admin-users', 'technicians'],
    queryFn: () => api.get<Paginated<User>>('/admin/users', { role: 'TECHNICIAN', status: 'ACTIVE', pageSize: 100 }),
    enabled: open,
  });
  return (
    <Dialog open={open} onClose={onClose} title="Assign a technician">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = formData(e.currentTarget);
          onSubmit({ technicianId: v.technicianId, note: v.note || undefined });
        }}
        className="space-y-4"
      >
        <Field label="Technician">
          {(p) => (
            <Select {...p} name="technicianId" required>
              {techs.data?.items.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                  {u.technicianProfile?.serviceArea ? `, ${u.technicianProfile.serviceArea}` : ''}
                  {u.technicianProfile ? `, ${u.technicianProfile.experienceYears} yrs` : ''}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Note for them (optional)">{(p) => <Textarea {...p} name="note" className="min-h-16" />}</Field>
        <FormError message={error} />
        <Button loading={busy}>Assign</Button>
      </form>
    </Dialog>
  );
}
