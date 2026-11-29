'use client';

import dynamic from 'next/dynamic';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox, Field, FormError, Input, Textarea } from '@/components/ui/form';
import { AMENITY_OPTIONS, WEEKDAYS } from '@/lib/format';
import type { Garage, OpeningHours } from '@/lib/types';

const LocationPicker = dynamic(() => import('@/components/map/location-picker'), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-[#dfe5e3]" />,
});

type DayKey = keyof OpeningHours;
const ALL_DAY: OpeningHours = Object.fromEntries(WEEKDAYS.map(([d]) => [d, { open: '00:00', close: '24:00' }])) as OpeningHours;

export interface GarageInput {
  name: string;
  description: string;
  addressLine: string;
  area: string;
  latitude: number;
  longitude: number;
  contactPhone?: string;
  amenities: string[];
  openingHours: OpeningHours;
}

/** Details, location and weekly hours of a garage; used for new and existing listings. */
export function GarageForm({
  garage,
  submitLabel,
  busy,
  error,
  onSubmit,
}: {
  garage?: Garage;
  submitLabel: string;
  busy?: boolean;
  error?: string | null;
  onSubmit: (input: GarageInput) => void;
}) {
  const [lat, setLat] = useState<number | null>(garage?.latitude ?? null);
  const [lng, setLng] = useState<number | null>(garage?.longitude ?? null);
  const [hours, setHours] = useState<OpeningHours>(garage?.openingHours ?? ALL_DAY);
  const [localError, setLocalError] = useState<string | null>(null);

  const setDay = (day: DayKey, value: OpeningHours[DayKey]) => setHours((h) => ({ ...h, [day]: value }));

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (lat == null || lng == null) return setLocalError('Click the map to mark where drivers enter the garage.');
    for (const [day, label] of WEEKDAYS) {
      const h = hours[day];
      if (h && h.close !== '24:00' && h.close <= h.open) return setLocalError(`${label}: closing time must be after opening time.`);
    }
    setLocalError(null);
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? '').trim();
    onSubmit({
      name: s('name'),
      description: s('description'),
      addressLine: s('addressLine'),
      area: s('area'),
      contactPhone: s('contactPhone') || undefined,
      latitude: lat,
      longitude: lng,
      amenities: f.getAll('amenities').map(String),
      openingHours: hours,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-8">
      <section className="grid gap-4 sm:grid-cols-2">
        <Field label="Garage name" className="sm:col-span-2" hint="What drivers will see, e.g. 'Banani Road 11 Garage'.">
          {(p) => <Input {...p} name="name" defaultValue={garage?.name} required minLength={3} maxLength={120} />}
        </Field>
        <Field label="Street address">
          {(p) => <Input {...p} name="addressLine" defaultValue={garage?.addressLine} required minLength={5} />}
        </Field>
        <Field label="Area">{(p) => <Input {...p} name="area" defaultValue={garage?.area} required placeholder="Banani" />}</Field>
        <Field label="Phone for drivers" hint="Optional. Shown on the garage page.">
          {(p) => <Input {...p} name="contactPhone" type="tel" defaultValue={garage?.contactPhone ?? ''} placeholder="01XXXXXXXXX" />}
        </Field>
        <Field label="How to find you" className="sm:col-span-2" hint="Entrance, level, landmarks, height limit.">
          {(p) => <Textarea {...p} name="description" defaultValue={garage?.description} maxLength={2000} />}
        </Field>
      </section>

      <section>
        <h2 className="text-xl">Entrance on the map</h2>
        <p className="mb-3 text-sm text-ink-2">Click the map where drivers turn in. Drag the pin to adjust.</p>
        <div className="h-72 overflow-hidden rounded-[var(--radius-lg)] border border-line">
          <LocationPicker
            lat={lat}
            lng={lng}
            onChange={(a, b) => {
              setLat(a);
              setLng(b);
            }}
          />
        </div>
        <p className="num mt-1.5 text-xs text-ink-3">{lat != null ? `${lat}, ${lng}` : 'Not placed yet'}</p>
      </section>

      <section>
        <h2 className="mb-3 text-xl">Opening hours</h2>
        <div className="divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
          {WEEKDAYS.map(([day, label]) => {
            const h = hours[day];
            const allDay = h?.open === '00:00' && h.close === '24:00';
            return (
              <div key={day} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="w-24 font-semibold">{label}</span>
                <Checkbox label="Open" checked={Boolean(h)} onChange={(e) => setDay(day, e.target.checked ? { open: '08:00', close: '22:00' } : null)} />
                {h ? (
                  <>
                    <Checkbox label="24 hours" checked={allDay} onChange={(e) => setDay(day, e.target.checked ? { open: '00:00', close: '24:00' } : { open: '08:00', close: '22:00' })} />
                    {!allDay ? (
                      <span className="flex items-center gap-2">
                        <Input type="time" step={900} aria-label={`${label} opens`} className="h-9 w-32" value={h.open} onChange={(e) => setDay(day, { ...h, open: e.target.value })} />
                        <span className="text-ink-3">to</span>
                        <Input type="time" step={900} aria-label={`${label} closes`} className="h-9 w-32" value={h.close === '24:00' ? '23:59' : h.close} onChange={(e) => setDay(day, { ...h, close: e.target.value })} />
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-sm text-ink-3">Closed</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl">What drivers get</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {AMENITY_OPTIONS.map((a) => (
            <Checkbox key={a.value} name="amenities" value={a.value} label={a.label} defaultChecked={garage?.amenities.includes(a.value)} />
          ))}
        </div>
      </section>

      <FormError message={localError ?? error} />
      <Button size="lg" loading={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
