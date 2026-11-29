/**
 * The one way the web app talks to the API.
 *
 * Requests go to this app's own /api/* (rewritten to the API server), so the
 * httpOnly auth cookies are first-party and never touched by JavaScript.
 * A 401 triggers one shared refresh attempt and a single retry; if the
 * refresh fails the session is over and listeners are told.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: string[],
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

const BASE = '/api/v1';
export const SESSION_EXPIRED = 'chargehub:session-expired';

let refreshing: Promise<boolean> | null = null;

function refreshOnce() {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'same-origin' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

function url(path: string, query?: Query) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return `${BASE}${path}${s ? `?${s}` : ''}`;
}

async function request<T>(path: string, opts: Options = {}, retried = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url(path, opts.query), {
      method: opts.method ?? 'GET',
      credentials: 'same-origin',
      headers: opts.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'Could not reach ChargeHub. Check your connection and try again.');
  }

  if (res.status === 401 && !retried && !path.startsWith('/auth/')) {
    if (await refreshOnce()) return request<T>(path, opts, true);
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED));
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const body = data as { message?: string; details?: string[] } | null;
    const message =
      res.status === 429
        ? 'Too many attempts. Wait a minute and try again.'
        : res.status >= 500
          ? 'Something went wrong on our side. Try again in a moment.'
          : (body?.message ?? 'Request failed');
    throw new ApiError(res.status, message, body?.details);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>(path, { query, signal }),
  post: <T>(path: string, body: unknown = {}) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T = void>(path: string) => request<T>(path, { method: 'DELETE' }),
  refresh: refreshOnce,
};

/** First validation detail if any, else the message: what to show under a form. */
export function errorText(err: unknown) {
  if (err instanceof ApiError) return err.details?.[0] ?? err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
