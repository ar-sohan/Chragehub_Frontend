'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';

import { api, ApiError, SESSION_EXPIRED } from './api';
import type { Role, User } from './types';

/** Where each role lands after signing in. */
export function homeFor(role: Role) {
  return { DRIVER: '/bookings', GARAGE_OWNER: '/owner', TECHNICIAN: '/tech', ADMIN: '/admin' }[role];
}

interface Session {
  user: User | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (body: Record<string, unknown>) => Promise<User>;
  signOut: () => Promise<void>;
  refresh: () => Promise<unknown>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  const me = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.get<User>('/users/me');
      } catch (err) {
        // Not signed in is a state, not an error.
        if (err instanceof ApiError && err.status === 401) return null;
        if (err instanceof ApiError && err.status === 403) {
          // Locked account: clear its cookies so routing doesn't treat it as signed in.
          await api.post('/auth/logout').catch(() => undefined);
          return null;
        }
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  useEffect(() => {
    const onExpired = () => {
      qc.setQueryData(['me'], null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      if (!['/', '/login', '/register'].includes(pathname) && !pathname.startsWith('/garages')) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}&expired=1`);
      }
    };
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, [qc, router, pathname]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { user } = await api.post<{ user: User }>('/auth/login', { email, password });
      qc.setQueryData(['me'], user);
      return user;
    },
    [qc],
  );

  const signUp = useCallback(
    async (body: Record<string, unknown>) => {
      const { user } = await api.post<{ user: User }>('/auth/register', body);
      qc.setQueryData(['me'], user);
      return user;
    },
    [qc],
  );

  const signOut = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    qc.clear();
    qc.setQueryData(['me'], null);
    router.replace('/');
  }, [qc, router]);

  const value = useMemo<Session>(
    () => ({
      user: me.data ?? null,
      status: me.isPending ? 'loading' : me.data ? 'authenticated' : 'anonymous',
      signIn,
      signUp,
      signOut,
      refresh: me.refetch,
    }),
    [me.data, me.isPending, me.refetch, signIn, signUp, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}
