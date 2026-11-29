'use client';

import { useQuery } from '@tanstack/react-query';
import { LocateFixed, Search } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState, type FormEvent } from 'react';

import { DHAKA, priceLabel, type MapPin } from '@/components/map/pins';
import { SiteFooter, SiteHeader } from '@/components/site/site-header';
import { Button, ButtonLink } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/layout';
import { Tag } from '@/components/ui/status';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { bdt, CONNECTOR_OPTIONS, connectorName, dhakaDate, dhakaInstant, plural } from '@/lib/format';
import type { GarageHit, Paginated } from '@/lib/types';

const GarageMap = dynamic(() => import('@/components/map/garage-map'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-[#dfe5e3]" />,
});

const DURATIONS = [1, 2, 3, 4, 6, 8];

function nextSlot() {
  const d = new Date(Date.now() + 15 * 60_000);
  const mins = Math.ceil((d.getUTCHours() * 60 + d.getUTCMinutes() + 360) / 30) * 30; // Dhaka = UTC+6
  const hh = String(Math.floor((mins % 1440) / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function FindParking() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [active, setActive] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [mapOnMobile, setMapOnMobile] = useState(false);

  const filters = {
    q: params.get('q') ?? '',
    kind: params.get('kind') ?? '',
    connector: params.get('connector') ?? '',
    date: params.get('date') ?? '',
    time: params.get('time') ?? '',
    hours: params.get('hours') ?? '2',
    lat: params.get('lat'),
    lng: params.get('lng'),
  };
  const near = filters.lat && filters.lng ? { lat: Number(filters.lat), lng: Number(filters.lng) } : null;

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const slot = useMemo(() => {
    if (!filters.date || !filters.time) return null;
    const from = dhakaInstant(filters.date, filters.time);
    const to = new Date(new Date(from).getTime() + Number(filters.hours) * 3_600_000).toISOString();
    return { from, to };
  }, [filters.date, filters.time, filters.hours]);

  const query = {
    q: filters.q || undefined,
    kind: filters.kind || undefined,
    connector: filters.connector || undefined,
    lat: near?.lat ?? DHAKA[0],
    lng: near?.lng ?? DHAKA[1],
    radiusKm: near ? 10 : 25,
    pageSize: 50,
    ...(slot ?? {}),
  };
  const results = useQuery({
    queryKey: ['garage-search', query],
    queryFn: ({ signal }) => api.get<Paginated<GarageHit>>('/garages', query, signal),
    placeholderData: (prev) => prev,
  });

  const pins: MapPin[] = useMemo(
    () =>
      (results.data?.items ?? []).map((g) => ({
        id: g.id,
        lat: g.latitude,
        lng: g.longitude,
        charging: g.chargingBays > 0,
        label: priceLabel(g.minPrice),
        title: g.name,
      })),
    [results.data],
  );

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        set({ lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4) });
      },
      () => setLocating(false),
      { timeout: 8000 },
    );
  };

  const submitSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    set({ q: (new FormData(e.currentTarget).get('q') as string).trim() || null });
  };

  const withWindow = (id: string) =>
    slot ? `/garages/${id}?date=${filters.date}&time=${filters.time}&hours=${filters.hours}` : `/garages/${id}`;

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <SiteHeader />

      <section className="border-b border-line bg-concrete">
        <div className="mx-auto max-w-7xl px-4 pt-8 pb-5 sm:px-6">
          <h1 className="text-4xl sm:text-[3.4rem] sm:leading-[1]">Where are you parking?</h1>
          <p className="mt-3 max-w-[60ch] text-lg text-ink-2">
            Book a parking or charging bay in a Dhaka garage by the hour. Pick a time, hold the bay, pay with card,
            bKash or Nagad.
          </p>

          <div className="mt-6 grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <form onSubmit={submitSearch} className="flex gap-2">
              <label className="sr-only" htmlFor="q">
                Area or garage name
              </label>
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
                <Input id="q" name="q" defaultValue={filters.q} placeholder="Gulshan, Banani, Uttara…" className="h-12 pl-10 text-base" />
              </div>
              <Button size="lg">Search</Button>
              <Button
                type="button"
                size="lg"
                variant="secondary"
                onClick={locate}
                loading={locating}
                icon={<LocateFixed className="size-5" />}
                aria-label="Use my location"
                title="Use my location"
              >
                <span className="hidden sm:inline">Near me</span>
              </Button>
            </form>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1.2fr_1fr_0.9fr]">
              <label className="sr-only" htmlFor="date">
                Date
              </label>
              <Input
                id="date"
                type="date"
                className="h-12"
                min={dhakaDate()}
                value={filters.date}
                onChange={(e) => set({ date: e.target.value || null, time: filters.time || nextSlot() })}
              />
              <label className="sr-only" htmlFor="time">
                Start time
              </label>
              <Input
                id="time"
                type="time"
                step={900}
                className="h-12"
                value={filters.time}
                onChange={(e) => set({ time: e.target.value || null, date: filters.date || dhakaDate() })}
              />
              <label className="sr-only" htmlFor="hours">
                How long
              </label>
              <Select id="hours" className="col-span-2 h-12 sm:col-span-1" value={filters.hours} onChange={(e) => set({ hours: e.target.value })}>
                {DURATIONS.map((h) => (
                  <option key={h} value={h}>
                    {h} h
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {[
              ['', 'Any bay'],
              ['CHARGING', 'Charging'],
              ['PARKING', 'Parking only'],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => set({ kind: value || null })}
                aria-pressed={filters.kind === value}
                className={cn(
                  'h-9 rounded-[var(--radius-md)] border px-3 text-sm font-semibold',
                  filters.kind === value ? 'border-ink bg-ink text-white' : 'border-line-strong bg-surface hover:border-ink',
                )}
              >
                {label}
              </button>
            ))}
            <label className="sr-only" htmlFor="connector">
              Connector
            </label>
            <Select
              id="connector"
              className="h-9 w-44 text-sm"
              value={filters.connector}
              onChange={(e) => set({ connector: e.target.value || null, kind: e.target.value ? 'CHARGING' : filters.kind || null })}
            >
              <option value="">Any connector</option>
              {CONNECTOR_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
            {slot || filters.q || filters.kind || filters.connector || near ? (
              <button onClick={() => router.replace(pathname)} className="px-2 text-sm font-semibold text-park hover:underline">
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Full-bleed: the list lines up with the page column, the map runs to the edge. */}
      <section className="grid w-full flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,calc(max(0px,(100vw-80rem)/2)+28rem))_minmax(0,1fr)]">
        <div className="px-4 py-5 sm:px-6 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:pr-6 lg:pl-[calc(max(0px,(100vw-80rem)/2)+1.5rem)]">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm text-ink-2" aria-live="polite">
              {results.data
                ? `${plural(results.data.total, 'garage')}${slot ? ' with a free bay then' : near ? ' within 10 km' : ' in Dhaka'}`
                : 'Searching…'}
            </p>
            <button className="text-sm font-semibold text-park lg:hidden" onClick={() => setMapOnMobile((v) => !v)}>
              {mapOnMobile ? 'Show list' : 'Show map'}
            </button>
          </div>

          <div className={cn(mapOnMobile ? 'hidden lg:block' : 'block')}>
            {results.isPending ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-28" />
                ))}
              </div>
            ) : results.isError ? (
              <ErrorState error={results.error} retry={() => void results.refetch()} />
            ) : !results.data.items.length ? (
              <EmptyState
                title={slot ? 'Nothing free for that time' : 'No garages match'}
                body={slot ? 'Try a shorter stay, another time, or a wider area.' : 'Try another area or remove a filter.'}
              />
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {results.data.items.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={withWindow(g.id)}
                      onMouseEnter={() => setActive(g.id)}
                      onFocus={() => setActive(g.id)}
                      className={cn('block px-1 py-4 hover:bg-surface/70', active === g.id && 'bg-surface')}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-display text-xl font-semibold leading-tight">{g.name}</p>
                          <p className="mt-0.5 truncate text-sm text-ink-2">
                            {g.addressLine}
                            {g.distanceKm != null ? `, ${g.distanceKm.toFixed(1)} km away` : ''}
                          </p>
                        </div>
                        <p className="num shrink-0 text-right">
                          <span className="block text-sm text-ink-3">from</span>
                          <span className="font-display text-xl font-semibold">{bdt(g.minPrice)}</span>
                          <span className="text-sm text-ink-3">/h</span>
                        </p>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {g.chargingBays ? (
                          <Tag tone="charge">
                            {plural(g.chargingBays, 'charger')}
                            {g.maxPowerKw ? `, up to ${g.maxPowerKw} kW` : ''}
                          </Tag>
                        ) : null}
                        {g.bayCount - g.chargingBays > 0 ? (
                          <Tag tone="park">{plural(g.bayCount - g.chargingBays, 'parking bay')}</Tag>
                        ) : null}
                        {g.connectors.map((c) => (
                          <Tag key={c} tone="neutral">
                            {connectorName(c)}
                          </Tag>
                        ))}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div
          className={cn(
            'h-[70dvh] border-line lg:sticky lg:top-0 lg:block lg:h-[calc(100dvh-4rem)] lg:border-l',
            mapOnMobile ? 'block' : 'hidden',
          )}
        >
          <GarageMap
            pins={pins}
            activeId={active}
            onSelect={(id) => router.push(withWindow(id))}
            center={near ? [near.lat, near.lng] : DHAKA}
          />
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2">
          <div>
            <h2 className="text-3xl">Have an empty driveway or garage?</h2>
            <p className="mt-3 max-w-[52ch] text-ink-2">
              List parking bays or a charger, set your hours and hourly price, and get paid to bKash, Nagad or your
              bank. You see every booking before the car arrives.
            </p>
            <ButtonLink href="/register?as=GARAGE_OWNER" className="mt-5">
              List your space
            </ButtonLink>
          </div>
          <div>
            <h2 className="text-3xl">Install or repair chargers?</h2>
            <p className="mt-3 max-w-[52ch] text-ink-2">
              Garages report faults here. Approved technicians pick up jobs near them, log the fix, and the bay goes
              back into service.
            </p>
            <ButtonLink href="/register?as=TECHNICIAN" variant="secondary" className="mt-5">
              Apply as a technician
            </ButtonLink>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense>
      <FindParking />
    </Suspense>
  );
}
