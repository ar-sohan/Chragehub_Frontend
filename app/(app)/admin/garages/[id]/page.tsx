'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { BayPlate, BaySpec } from '@/components/ui/bay-plate';
import { Button } from '@/components/ui/button';
import { Field, FormError, Textarea } from '@/components/ui/form';
import { ErrorState, Facts, PageHeader, Panel, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag, Tag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { amenityName, bdt, formatDateTime, WEEKDAYS } from '@/lib/format';
import { formData } from '@/lib/forms';
import type { Garage } from '@/lib/types';

const GarageMap = dynamic(() => import('@/components/map/garage-map'), { ssr: false });

export default function AdminGaragePage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<'reject' | 'suspend' | null>(null);
  const q = useQuery({ queryKey: ['admin-garages', id], queryFn: () => api.get<Garage>(`/admin/garages/${id}`) });

  const review = useMutation({
    mutationFn: ({ decision, note }: { decision: 'approve' | 'reject' | 'suspend'; note?: string }) =>
      api.post<Garage>(`/admin/garages/${id}/${decision}`, { note }),
    onSuccess: (g, { decision }) => {
      qc.setQueryData(['admin-garages', id], { ...q.data, ...g });
      void qc.invalidateQueries({ queryKey: ['admin-garages'] });
      void qc.invalidateQueries({ queryKey: ['admin-overview'] });
      setDialog(null);
      toast({ approve: 'Garage is live', reject: 'Sent back to the owner', suspend: 'Garage suspended' }[decision]);
    },
  });

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const g = q.data;

  return (
    <>
      <Link href="/admin/garages" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4" /> Garages
      </Link>
      <PageHeader
        title={g.name}
        description={`${g.addressLine}, ${g.area}, ${g.city}`}
        actions={
          <>
            <StatusTag status={g.status} className="h-10 px-3 text-sm" />
            {g.status === 'PENDING_REVIEW' || g.status === 'SUSPENDED' ? (
              <Button variant="charge" loading={review.isPending} onClick={() => review.mutate({ decision: 'approve' })}>
                {g.status === 'SUSPENDED' ? 'Reinstate' : 'Approve'}
              </Button>
            ) : null}
            {g.status === 'PENDING_REVIEW' ? (
              <Button variant="secondary" onClick={() => setDialog('reject')}>
                Send back
              </Button>
            ) : null}
            {g.status === 'ACTIVE' ? (
              <Button variant="danger" onClick={() => setDialog('suspend')}>
                Suspend
              </Button>
            ) : null}
          </>
        }
      />
      {g.reviewNote ? <p className="mb-6 rounded-[var(--radius-md)] bg-ink/5 px-4 py-3 text-sm">Last review note: {g.reviewNote}</p> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Panel title="Check before approving">
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">
              <li>The pin is on the actual entrance and matches the address.</li>
              <li>Bay labels, connectors and power ratings are plausible for the site.</li>
              <li>Prices are within the usual range for the area.</li>
              <li>The owner&apos;s phone number answers.</li>
            </ul>
          </Panel>
          <div className="h-72 overflow-hidden rounded-[var(--radius-lg)] border border-line">
            <GarageMap
              pins={[{ id: g.id, lat: g.latitude, lng: g.longitude, charging: g.bays.some((b) => b.kind === 'CHARGING'), label: g.area, title: g.name }]}
            />
          </div>
          <Panel title={`Bays (${g.bays.length})`} bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {g.bays.map((b) => (
                <li key={b.id} className="flex items-center gap-4 px-5 py-3">
                  <BayPlate bay={b} size="sm" />
                  <BaySpec bay={b} className="flex-1 text-ink" />
                  <span className="num font-semibold">{bdt(b.pricePerHour)}/h</span>
                  <StatusTag status={b.status} />
                </li>
              ))}
            </ul>
          </Panel>
          {g.description ? (
            <Panel title="Directions for drivers">
              <p className="whitespace-pre-line text-ink-2">{g.description}</p>
            </Panel>
          ) : null}
        </div>
        <aside className="space-y-4">
          <Panel>
            <Facts
              items={[
                ['Owner', g.owner?.fullName ?? ''],
                ['Phone', g.owner?.phone ?? '—'],
                ['Email', g.owner?.email ?? ''],
                ['Garage phone', g.contactPhone ?? '—'],
                ['Listed', formatDateTime(g.createdAt)],
              ]}
            />
          </Panel>
          <Panel title="Hours">
            <Facts
              items={WEEKDAYS.map(([d, label]) => {
                const h = g.openingHours[d];
                return [label, h ? (h.open === '00:00' && h.close === '24:00' ? '24 hours' : `${h.open}–${h.close}`) : 'Closed'] as [string, string];
              })}
            />
          </Panel>
          {g.amenities.length ? (
            <div className="flex flex-wrap gap-1.5">
              {g.amenities.map((a) => (
                <Tag key={a}>{amenityName(a)}</Tag>
              ))}
            </div>
          ) : null}
        </aside>
      </div>

      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog === 'reject' ? 'Send back to the owner' : 'Suspend this garage'}
        description={dialog === 'reject' ? 'Say exactly what to fix. They can resubmit after editing.' : 'It disappears from search immediately. Existing bookings are not cancelled automatically.'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            review.mutate({ decision: dialog!, note: formData(e.currentTarget).note });
          }}
          className="space-y-4"
        >
          <Field label="Note for the owner">{(p) => <Textarea {...p} name="note" required minLength={5} />}</Field>
          <FormError message={review.error ? errorText(review.error) : null} />
          <Button variant={dialog === 'suspend' ? 'danger' : 'primary'} loading={review.isPending}>
            {dialog === 'reject' ? 'Send back' : 'Suspend'}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
