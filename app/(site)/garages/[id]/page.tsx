'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronLeft, Clock, Phone } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';

import { DayBoard, hhmm, overlaps, toMin, type Selection } from '@/components/garage/day-board';
import { SiteFooter, SiteHeader } from '@/components/site/site-header';
import { BayPlate, BaySpec } from '@/components/ui/bay-plate';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select } from '@/components/ui/form';
import { ErrorState, Skeleton } from '@/components/ui/layout';
import { Tag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { amenityName, bdt, dhakaDate, dhakaInstant, formatDate, formatDuration, WEEKDAYS } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Availability, Booking, Garage, Quote } from '@/lib/types';

const GarageMap = dynamic(() => import('@/components/map/garage-map'), { ssr: false });

const DURATIONS = [30, 60, 90, 120, 180, 240, 360, 480, 720];

function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00+06:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return dhakaDate(d);
}

function dhakaNowMinute() {
  const d = new Date();
  return (d.getUTCHours() * 60 + d.getUTCMinutes() + 360) % 1440;
}

function GaragePage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { user } = useSession();
  const today = dhakaDate();

  const [date, setDate] = useState(search.get('date') ?? today);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [plate, setPlate] = useState('');

  const garage = useQuery({ queryKey: ['garage', id], queryFn: () => api.get<Garage>(`/garages/${id}`) });
  const availability = useQuery({
    queryKey: ['availability', id, date],
    queryFn: () => api.get<Availability>(`/garages/${id}/availability`, { date }),
    refetchInterval: 30_000,
  });

  const av = availability.data;
  const isToday = date === today;
  const nowMinute = isToday ? dhakaNowMinute() : null;
  const earliest = nowMinute != null ? Math.floor(nowMinute / 15) * 15 : 0;

  // First sensible default: the time asked for on the search page, or the next free slot.
  const effective: Selection | null = useMemo(() => {
    if (selection || !av?.openingHours || !garage.data) return selection;
    const firstBay = av.bays.find((b) => b.status === 'ACTIVE');
    if (!firstBay) return null;
    const open = toMin(av.openingHours.open);
    const wanted = search.get('time') ? toMin(search.get('time')!) : Math.max(open, earliest + 15);
    const duration = Number(search.get('hours') ?? 2) * 60;
    const start = Math.max(open, Math.ceil(wanted / 15) * 15);
    const free = av.bays.find(
      (b) => b.status === 'ACTIVE' && !overlaps(av, { bayId: b.bayId, start, duration }),
    );
    return { bayId: (free ?? firstBay).bayId, start, duration };
  }, [selection, av, garage.data, search, earliest]);

  const sel = effective;
  const bay = garage.data?.bays.find((b) => b.id === sel?.bayId);
  const startsAt = sel ? dhakaInstant(date, hhmm(sel.start)) : null;
  const endsAt = sel && startsAt ? new Date(new Date(startsAt).getTime() + sel.duration * 60_000).toISOString() : null;
  const close = av?.openingHours ? toMin(av.openingHours.close) : 1440;
  const open = av?.openingHours ? toMin(av.openingHours.open) : 0;

  const quote = useQuery({
    queryKey: ['quote', sel?.bayId, startsAt, endsAt],
    queryFn: () => api.get<Quote>('/bookings/quote', { bayId: sel!.bayId, startsAt: startsAt!, endsAt: endsAt! }),
    enabled: Boolean(sel && startsAt && endsAt),
    retry: false,
  });

  const hold = useMutation({
    mutationFn: () =>
      api.post<Booking>('/bookings', {
        bayId: sel!.bayId,
        startsAt,
        endsAt,
        vehiclePlate: plate || undefined,
      }),
    onSuccess: (b) => router.push(`/bookings/${b.id}`),
  });

  const startOptions = useMemo(() => {
    const out: number[] = [];
    for (let m = Math.max(open, isToday ? earliest : 0); m + 30 <= close; m += 15) out.push(m);
    return out;
  }, [open, close, isToday, earliest]);

  if (garage.isPending) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-10 sm:px-6">
        <Skeleton className="h-12 w-96" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (garage.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState error={garage.error} />
        <Link href="/" className="mt-4 inline-block font-semibold text-park">
          Back to search
        </Link>
      </div>
    );
  }

  const g = garage.data;
  const todayKey = WEEKDAYS[(new Date(`${date}T12:00:00+06:00`).getUTCDay() + 6) % 7][0];
  const hoursToday = g.openingHours[todayKey];
  const clash = sel && av ? overlaps(av, sel) : false;
  const unavailable = clash || (quote.data && !quote.data.available);
  const ownGarage = user?.id === g.ownerId;

  const signInFirst = () =>
    router.push(`/login?next=${encodeURIComponent(`/garages/${id}?date=${date}&time=${sel ? hhmm(sel.start) : ''}&hours=${(sel?.duration ?? 120) / 60}`)}`);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Link href="/" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
          <ChevronLeft className="size-4" /> All garages
        </Link>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-8">
            <header>
              <h1 className="text-4xl leading-tight sm:text-5xl">{g.name}</h1>
              <p className="mt-2 text-lg text-ink-2">
                {g.addressLine}, {g.area}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-2">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden />
                  {hoursToday
                    ? hoursToday.open === '00:00' && hoursToday.close === '24:00'
                      ? 'Open 24 hours'
                      : `Open ${hoursToday.open}–${hoursToday.close} on ${formatDate(`${date}T12:00:00+06:00`)}`
                    : `Closed on ${formatDate(`${date}T12:00:00+06:00`)}`}
                </span>
                {g.contactPhone ? (
                  <a href={`tel:${g.contactPhone}`} className="inline-flex items-center gap-1.5 hover:text-ink">
                    <Phone className="size-4" aria-hidden /> {g.contactPhone}
                  </a>
                ) : null}
                {g.hostName ? <span>Hosted by {g.hostName}</span> : null}
              </div>
              {g.amenities.length ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.amenities.map((a) => (
                    <Tag key={a} tone="neutral">
                      {amenityName(a)}
                    </Tag>
                  ))}
                </div>
              ) : null}
            </header>

            <section aria-labelledby="schedule">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="schedule" className="text-2xl">
                    Pick a bay and a time
                  </h2>
                  <p className="text-sm text-ink-2">Click a free stretch of a lane. Times are Dhaka time.</p>
                </div>
                <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Day">
                  {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d, i) => (
                    <button
                      key={d}
                      onClick={() => {
                        setDate(d);
                        setSelection(null);
                      }}
                      aria-pressed={d === date}
                      className={`num h-9 shrink-0 rounded-[var(--radius-md)] border px-2.5 text-sm font-semibold ${
                        d === date ? 'border-ink bg-ink text-white' : 'border-line-strong bg-surface hover:border-ink'
                      }`}
                    >
                      {i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : formatDate(`${d}T12:00:00+06:00`).split(',')[0]}
                    </button>
                  ))}
                </div>
              </div>
              {av ? (
                <DayBoard
                  availability={av}
                  selection={sel}
                  nowMinute={nowMinute}
                  onSelect={(bayId, start) => {
                    const duration = sel?.duration ?? 120;
                    const s = Math.max(isToday ? earliest : open, Math.min(start, close - duration));
                    setSelection({ bayId, start: s, duration: Math.min(duration, close - s) });
                  }}
                />
              ) : availability.isError ? (
                <ErrorState error={availability.error} retry={() => void availability.refetch()} />
              ) : (
                <Skeleton className="h-56" />
              )}
            </section>

            <section aria-labelledby="bays">
              <h2 id="bays" className="mb-3 text-2xl">
                Bays
              </h2>
              <ul className="divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
                {g.bays.map((b) => (
                  <li key={b.id} className="flex items-center gap-4 px-4 py-3">
                    <BayPlate bay={b} />
                    <div className="min-w-0 flex-1">
                      <BaySpec bay={b} className="block text-base text-ink" />
                      {b.notes ? <p className="text-sm text-ink-3">{b.notes}</p> : null}
                    </div>
                    {b.status === 'OUT_OF_SERVICE' ? (
                      <Tag tone="fault">Out of service</Tag>
                    ) : (
                      <p className="num text-right">
                        <span className="font-display text-xl font-semibold">{bdt(b.pricePerHour)}</span>
                        <span className="text-sm text-ink-3">/h</span>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {g.description ? (
              <section>
                <h2 className="mb-2 text-2xl">Getting there</h2>
                <p className="max-w-[68ch] whitespace-pre-line text-ink-2">{g.description}</p>
              </section>
            ) : null}

            <div className="h-64 overflow-hidden rounded-[var(--radius-lg)] border border-line">
              <GarageMap
                interactive={false}
                pins={[{ id: g.id, lat: g.latitude, lng: g.longitude, charging: g.bays.some((b) => b.kind === 'CHARGING'), label: g.area, title: g.name }]}
              />
            </div>
          </div>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-[var(--radius-lg)] border-2 border-ink bg-surface p-5">
              <h2 className="text-2xl">Your booking</h2>
              {sel && bay ? (
                <div className="mt-4 space-y-4">
                  <div className="flex items-center gap-3">
                    <BayPlate bay={bay} size="lg" />
                    <div>
                      <BaySpec bay={bay} className="block text-ink" />
                      <span className="num text-sm text-ink-3">{bdt(bay.pricePerHour)} per hour</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Start">
                      {(p) => (
                        <Select
                          {...p}
                          value={sel.start}
                          onChange={(e) => {
                            const start = Number(e.target.value);
                            setSelection({ ...sel, start, duration: Math.min(sel.duration, close - start) });
                          }}
                        >
                          {!startOptions.includes(sel.start) ? <option value={sel.start}>{hhmm(sel.start)}</option> : null}
                          {startOptions.map((m) => (
                            <option key={m} value={m}>
                              {hhmm(m)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    <Field label="For">
                      {(p) => (
                        <Select {...p} value={sel.duration} onChange={(e) => setSelection({ ...sel, duration: Number(e.target.value) })}>
                          {DURATIONS.filter((d) => sel.start + d <= close).map((d) => (
                            <option key={d} value={d}>
                              {formatDuration(d)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  </div>
                  <Field label="Number plate" hint="Optional. Helps the guard let you in.">
                    {(p) => (
                      <Input {...p} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="DHAKA METRO GA 11-2345" />
                    )}
                  </Field>

                  <div className="border-t border-line pt-4">
                    {unavailable ? (
                      <p className="text-sm font-semibold text-fault">
                        {quote.data?.reason ?? 'This bay is taken for part of that time. Move your slot or pick another bay.'}
                      </p>
                    ) : quote.data ? (
                      <div className="flex items-baseline justify-between">
                        <span className="text-ink-2">{formatDuration(quote.data.durationMinutes)} total</span>
                        <span className="num font-display text-3xl font-semibold">{bdt(quote.data.amount)}</span>
                      </div>
                    ) : quote.isError ? (
                      <p className="text-sm text-fault">{errorText(quote.error)}</p>
                    ) : (
                      <Skeleton className="h-9" />
                    )}
                  </div>

                  <FormError message={hold.error ? errorText(hold.error) : null} />
                  {ownGarage ? (
                    <p className="text-sm text-ink-2">This is your garage, so you can&apos;t book it.</p>
                  ) : user && user.role !== 'DRIVER' ? (
                    <p className="text-sm text-ink-2">Bookings are made from a driver account.</p>
                  ) : (
                    <Button
                      size="lg"
                      variant="charge"
                      className="w-full"
                      disabled={Boolean(unavailable) || !quote.data}
                      loading={hold.isPending}
                      onClick={() => (user ? hold.mutate() : signInFirst())}
                    >
                      {user ? 'Hold this bay' : 'Sign in to book'}
                    </Button>
                  )}
                  {quote.data && !unavailable ? (
                    <p className="text-sm text-ink-3">
                      We hold the bay for {quote.data.holdMinutes} minutes while you pay. Free cancellation up to 2
                      hours before the start.
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 text-ink-2">
                  {av && !av.openingHours ? 'Closed this day. Pick another day.' : 'Choose a bay and a time on the board.'}
                </p>
              )}
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <GaragePage />
    </Suspense>
  );
}
