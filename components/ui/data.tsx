'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-[var(--radius-lg)] border border-line bg-surface', className)}>
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn('border-b border-line bg-concrete/60 px-4 py-2.5 font-semibold text-ink-2', className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn('border-b border-line/70 px-4 py-3 align-middle', className)}>{children}</td>;
}

/** Tabs that live in the URL (?tab=...) so they survive reloads and can be shared. */
export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: Array<{ value: T; label: ReactNode; count?: number }>;
}) {
  return (
    <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={cn(
            '-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap',
            value === it.value ? 'border-ink text-ink' : 'border-transparent text-ink-3 hover:text-ink',
          )}
        >
          {it.label}
          {it.count ? (
            <span className="num rounded-[var(--radius-sm)] bg-mark px-1.5 text-xs text-ink">{it.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  pageCount,
  onPage,
}: {
  page: number;
  pageCount: number;
  onPage: (p: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
      <button
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className="rounded border border-line-strong px-3 py-1.5 font-semibold disabled:opacity-40"
      >
        Previous
      </button>
      <span className="num text-ink-2">
        Page {page} of {pageCount}
      </span>
      <button
        disabled={page >= pageCount}
        onClick={() => onPage(page + 1)}
        className="rounded border border-line-strong px-3 py-1.5 font-semibold disabled:opacity-40"
      >
        Next
      </button>
    </nav>
  );
}

/** A big figure with its meaning underneath; used sparingly on overview pages. */
export function Figure({
  value,
  label,
  href,
  tone,
}: {
  value: ReactNode;
  label: ReactNode;
  href?: string;
  tone?: 'mark' | 'fault';
}) {
  const body = (
    <>
      <span
        className={cn(
          'num font-display text-3xl font-semibold leading-none',
          tone === 'mark' && 'text-mark-ink',
          tone === 'fault' && 'text-fault',
        )}
      >
        {value}
      </span>
      <span className="mt-1.5 text-sm text-ink-2">{label}</span>
    </>
  );
  const cls = cn(
    'flex flex-col border-l-[3px] py-1 pl-4',
    tone === 'mark' ? 'border-mark' : tone === 'fault' ? 'border-fault' : 'border-line-strong',
  );
  return href ? (
    <Link href={href} className={cn(cls, 'hover:bg-ink/[.03]')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Minimal bar chart in SVG; values on hover via <title>. */
export function Bars({
  data,
  format = (n) => String(n),
  height = 120,
}: {
  data: Array<{ label: string; value: number }>;
  format?: (n: number) => string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(6, data.length);
  const offset = (100 - w * data.length) / 2;
  return (
    <figure>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="h-32 w-full" role="img" aria-label="Bar chart">
        <rect x="0" y={height - 0.6} width="100" height="0.6" className="fill-line-strong" />
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 4);
          return (
            <rect
              key={d.label}
              x={offset + i * w + w * 0.2}
              y={height - h}
              width={w * 0.6}
              height={Math.max(h, d.value ? 1.5 : 0.6)}
              className={d.value ? 'fill-ink' : 'fill-line'}
            >
              <title>{`${d.label}: ${format(d.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex text-xs text-ink-3" style={{ paddingInline: `${offset}%` }}>
        {data.length <= 8
          ? data.map((d) => (
              <span key={d.label} className="flex-1 text-center">
                {d.label}
              </span>
            ))
          : [data[0], data[data.length - 1]].map((d, i) => (
              <span key={d.label} className={i ? 'ml-auto' : ''}>
                {d.label}
              </span>
            ))}
      </figcaption>
    </figure>
  );
}
