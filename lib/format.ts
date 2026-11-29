/** All dates are shown in Dhaka time, the market the product serves. */
export const TZ = 'Asia/Dhaka';

const money = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const bdt = (n: number | null | undefined) => (n == null ? '—' : `৳${money.format(n)}`);

const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
const dateYearFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const formatDate = (d: string | Date) => dateFmt.format(new Date(d));
export const formatDateYear = (d: string | Date) => dateYearFmt.format(new Date(d));
export const formatTime = (d: string | Date) => timeFmt.format(new Date(d));
export const formatDateTime = (d: string | Date) => `${formatDate(d)}, ${formatTime(d)}`;

/** "Tue 1 Dec, 10:00–12:00" */
export function formatWindow(start: string | Date, end: string | Date) {
  return `${formatDate(start)}, ${formatTime(start)}–${formatTime(end)}`;
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** "3 min ago", "in 2 h" */
export function relative(d: string | Date) {
  const diff = new Date(d).getTime() - Date.now();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60_000) return 'just now';
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), 'minute');
  if (abs < 86_400_000) return rtf.format(Math.round(diff / 3_600_000), 'hour');
  return rtf.format(Math.round(diff / 86_400_000), 'day');
}

/** YYYY-MM-DD for a date in Dhaka. */
export function dhakaDate(d: Date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** ISO instant for a Dhaka wall-clock date + "HH:mm" (Bangladesh has no DST). */
export function dhakaInstant(date: string, hhmm: string) {
  return new Date(`${date}T${hhmm}:00+06:00`).toISOString();
}

const CONNECTORS: Record<string, string> = {
  TYPE2: 'Type 2',
  CCS2: 'CCS2',
  CHADEMO: 'CHAdeMO',
  GBT: 'GB/T',
  TYPE1: 'Type 1',
  SOCKET_3PIN: '3-pin socket',
};
export const connectorName = (c: string) => CONNECTORS[c] ?? c;
export const CONNECTOR_OPTIONS = Object.entries(CONNECTORS).map(([value, label]) => ({ value, label }));

const AMENITIES: Record<string, string> = {
  COVERED: 'Covered',
  CCTV: 'CCTV',
  SECURITY_GUARD: 'Guard on duty',
  RESTROOM: 'Restroom',
  WAITING_AREA: 'Waiting area',
  WIFI: 'Wi-Fi',
  CAFE_NEARBY: 'Café nearby',
  WHEELCHAIR_ACCESS: 'Step-free access',
};
export const amenityName = (a: string) => AMENITIES[a] ?? a;
export const AMENITY_OPTIONS = Object.entries(AMENITIES).map(([value, label]) => ({ value, label }));

export const WEEKDAYS = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
] as const;

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export const methodName = (p: { method: string; instrument?: string | null }) =>
  p.method === 'CARD' ? (p.instrument ?? 'Card') : p.method === 'BKASH' ? 'bKash' : 'Nagad';
