'use client';

import Link from 'next/link';

import { Logo } from '@/components/brand';
import { ButtonLink } from '@/components/ui/button';
import { homeFor, useSession } from '@/lib/session';

export function SiteHeader() {
  const { user, status } = useSession();
  return (
    <header className="border-b border-line bg-concrete">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          {user?.role !== 'GARAGE_OWNER' ? (
            <Link href="/register?as=GARAGE_OWNER" className="hidden px-3 py-2 font-medium text-ink-2 hover:text-ink sm:block">
              List your space
            </Link>
          ) : null}
          {status === 'loading' ? null : user ? (
            <ButtonLink href={homeFor(user.role)} variant="secondary" size="sm">
              {user.role === 'DRIVER' ? 'My bookings' : 'Open dashboard'}
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="px-2 py-2 font-medium whitespace-nowrap text-ink-2 hover:text-ink sm:px-3">
                Sign in
              </Link>
              <ButtonLink href="/register" size="sm">
                Create account
              </ButtonLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>ChargeHub, Dhaka. Payments in this build run in sandbox mode; no real money moves.</p>
        <div className="flex gap-5">
          <Link href="/register?as=GARAGE_OWNER" className="hover:text-ink">
            List your space
          </Link>
          <Link href="/register?as=TECHNICIAN" className="hover:text-ink">
            Work as a technician
          </Link>
        </div>
      </div>
    </footer>
  );
}
