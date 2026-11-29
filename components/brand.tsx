import Link from 'next/link';

import { cn } from '@/lib/cn';

/** The mark: a bay plate with a charge bolt in place of the number. */
export function Logo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <Link href="/" className={cn('inline-flex items-center gap-2', className)} aria-label="ChargeHub home">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden="true">
        <rect x="0.75" y="0.75" width="26.5" height="26.5" rx="3" className={inverted ? 'fill-white' : 'fill-surface'} stroke="currentColor" strokeWidth="1.5" />
        <rect x="0.75" y="0.75" width="5" height="26.5" className="fill-charge" />
        <path d="M17.5 5 10 15.5h5L13.5 23 21 12.5h-5z" className={inverted ? 'fill-ink' : 'fill-ink'} />
      </svg>
      <span className="font-display text-[1.45rem] font-bold leading-none tracking-wide">ChargeHub</span>
    </Link>
  );
}
