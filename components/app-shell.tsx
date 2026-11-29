'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileClock,
  Gauge,
  HandCoins,
  LogOut,
  Map,
  Menu,
  UserRound,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Logo } from '@/components/brand';
import { Skeleton } from '@/components/ui/layout';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { relative } from '@/lib/format';
import { homeFor, useSession } from '@/lib/session';
import type { Notification, Paginated, Role } from '@/lib/types';

type NavItem = { href: string; label: string; icon: typeof Map; exact?: boolean };

const NAV: Record<Role, NavItem[]> = {
  DRIVER: [
    { href: '/', label: 'Find a bay', icon: Map, exact: true },
    { href: '/bookings', label: 'My bookings', icon: CalendarClock },
    { href: '/payments', label: 'Payments', icon: CreditCard },
    { href: '/tickets', label: 'Reported issues', icon: Wrench },
  ],
  GARAGE_OWNER: [
    { href: '/owner', label: 'Today', icon: Gauge, exact: true },
    { href: '/owner/garages', label: 'Garages and bays', icon: Building2 },
    { href: '/owner/bookings', label: 'Bookings', icon: CalendarClock },
    { href: '/owner/earnings', label: 'Earnings', icon: HandCoins },
    { href: '/tickets', label: 'Maintenance', icon: Wrench },
  ],
  TECHNICIAN: [
    { href: '/tech', label: 'Jobs', icon: Wrench, exact: true },
    { href: '/tickets', label: 'Job history', icon: ClipboardList },
  ],
  ADMIN: [
    { href: '/admin', label: 'Overview', icon: Gauge, exact: true },
    { href: '/admin/payments', label: 'Payments', icon: CreditCard },
    { href: '/admin/garages', label: 'Garages', icon: Building2 },
    { href: '/admin/users', label: 'People', icon: Users },
    { href: '/admin/maintenance', label: 'Maintenance', icon: Wrench },
    { href: '/admin/payouts', label: 'Payouts', icon: HandCoins },
    { href: '/admin/audit', label: 'Audit log', icon: FileClock },
  ],
};

const ROLE_NAME: Record<Role, string> = {
  DRIVER: 'Driver',
  GARAGE_OWNER: 'Garage owner',
  TECHNICIAN: 'Technician',
  ADMIN: 'Admin',
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, status, signOut } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (status === 'anonymous') router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (!user) {
    return (
      <div className="flex min-h-dvh">
        <div className="hidden w-64 bg-ink lg:block" />
        <div className="flex-1 space-y-4 p-8">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-40 w-full max-w-3xl" />
        </div>
      </div>
    );
  }

  const nav = NAV[user.role];
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const sidebar = (
    <nav
      aria-label="Main"
      className="flex h-full flex-col"
      // Close the mobile drawer once a destination is picked.
      onClick={(e) => (e.target as HTMLElement).closest('a') && setMenuOpen(false)}
    >
      <div className="px-5 pt-5 pb-6 text-white">
        <Logo inverted />
      </div>
      <ul className="flex-1 space-y-0.5 px-3">
        {nav.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 font-medium',
                  active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white',
                )}
              >
                {active ? <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded bg-mark" /> : null}
                <item.icon className="size-[18px]" aria-hidden />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="space-y-0.5 border-t border-white/10 px-3 py-3">
        <Link
          href="/account"
          className={cn(
            'flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-white/80 hover:bg-white/5 hover:text-white',
            pathname === '/account' && 'bg-white/10 text-white',
          )}
        >
          <UserRound className="size-[18px]" aria-hidden />
          <span className="min-w-0">
            <span className="block truncate font-medium">{user.fullName}</span>
            <span className="block text-xs text-white/50">{ROLE_NAME[user.role]}</span>
          </span>
        </Link>
        <button
          onClick={() => void signOut()}
          className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-white/70 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="size-[18px]" aria-hidden />
          Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 bg-ink lg:block">{sidebar}</aside>

      {menuOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMenuOpen(false)} />
          <aside className="relative h-full w-72 bg-ink">{sidebar}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-concrete/95 px-4 backdrop-blur lg:px-8">
          <button
            className="-ml-1 rounded p-1.5 lg:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
          </div>
        </header>

        {user.status === 'PENDING_APPROVAL' ? (
          <div className="border-b border-mark/60 bg-mark-soft px-4 py-2.5 text-sm text-mark-ink lg:px-8">
            An admin is reviewing your technician profile. You can update it while you wait; jobs open up once
            you&apos;re approved.
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

/** Keeps people inside their own area; the API enforces this regardless. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useSession();
  const router = useRouter();
  const allowed = !user || roles.includes(user.role);
  useEffect(() => {
    if (user && !allowed) router.replace(homeFor(user.role));
  }, [user, allowed, router]);
  return allowed ? <>{children}</> : null;
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const router = useRouter();

  const unread = useQuery({
    queryKey: ['notifications', 'count'],
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    refetchInterval: 60_000,
  });
  const list = useQuery({
    queryKey: ['notifications', 'latest'],
    queryFn: () => api.get<Paginated<Notification>>('/notifications', { pageSize: 8 }),
    enabled: open,
  });
  const readAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const count = unread.data?.count ?? 0;

  const openItem = async (n: Notification) => {
    setOpen(false);
    if (!n.readAt) {
      await api.patch(`/notifications/${n.id}/read`, {}).catch(() => undefined);
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    }
    const href = notificationHref(n);
    if (href) router.push(href);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-[var(--radius-md)] p-2 hover:bg-ink/5"
        aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className="size-5" />
        {count ? (
          <span className="num absolute -top-0.5 -right-0.5 min-w-5 rounded-[var(--radius-sm)] bg-mark px-1 text-center text-xs font-bold leading-5 text-ink">
            {count > 99 ? '99+' : count}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="font-display text-lg font-semibold">Notifications</span>
            {count ? (
              <button onClick={() => readAll.mutate()} className="text-sm font-semibold text-park hover:underline">
                Mark all read
              </button>
            ) : null}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {list.isPending ? (
              <li className="p-4">
                <Skeleton className="h-10" />
              </li>
            ) : list.data?.items.length ? (
              list.data.items.map((n) => (
                <li key={n.id} className="border-b border-line/70 last:border-0">
                  <button onClick={() => void openItem(n)} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-concrete/60">
                    <span
                      aria-hidden
                      className={cn('mt-2 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-park')}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{n.title}</span>
                      <span className="line-clamp-2 block text-sm text-ink-2">{n.body}</span>
                      <span className="mt-0.5 block text-xs text-ink-3">{relative(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-4 py-6 text-sm text-ink-2">Nothing yet. Booking, payment and repair updates show up here.</li>
            )}
          </ul>
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-sm font-semibold text-park hover:bg-concrete/60">
            See all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export function notificationHref(n: Notification): string | null {
  const d = n.data ?? {};
  if (d.ticketId) return `/tickets/${d.ticketId}`;
  if (n.type === 'booking.new' && d.bookingId) return `/owner/bookings?focus=${d.bookingId}`;
  if (d.bookingId) return `/bookings/${d.bookingId}`;
  if (d.paymentId && n.type.startsWith('payment.awaiting')) return '/admin/payments';
  if (n.type.startsWith('payout.requested')) return '/admin/payouts';
  if (n.type.startsWith('payout.') || n.type.startsWith('earning.')) return '/owner/earnings';
  if (n.type === 'garage.submitted') return `/admin/garages/${d.garageId}`;
  if (d.garageId) return `/owner/garages/${d.garageId}`;
  if (n.type === 'technician.applied') return '/admin/users?status=PENDING_APPROVAL';
  return null;
}
