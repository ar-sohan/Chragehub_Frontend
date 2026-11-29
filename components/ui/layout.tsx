import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <h1 className="text-3xl leading-tight">{title}</h1>
        {description ? <p className="mt-1 max-w-[62ch] text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

/** A bordered region of a page. Titles describe what's inside, nothing more. */
export function Panel({
  title,
  aside,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('rounded-[var(--radius-lg)] border border-line bg-surface', className)}>
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 className="text-lg">{title}</h2>
          {aside}
        </div>
      ) : null}
      <div className={cn(!bodyClassName?.includes('p-0') && 'p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-[var(--radius-lg)] border border-dashed border-line-strong px-6 py-8">
      <p className="font-display text-xl font-semibold">{title}</p>
      {body ? <p className="max-w-[56ch] text-ink-2">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Could not load this. Check your connection.';
  return (
    <div role="alert" className="rounded-[var(--radius-lg)] border border-fault/30 bg-fault-soft px-5 py-4 text-fault">
      <p className="font-semibold">{message}</p>
      {retry ? (
        <button onClick={retry} className="mt-1 text-sm font-semibold underline underline-offset-2">
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[var(--radius-md)] bg-ink/[.07]', className)} />;
}

/** Definition list for key facts (price, window, plate...). */
export function Facts({ items, className }: { items: Array<[ReactNode, ReactNode]>; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-6 gap-y-2 text-sm', className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-ink-3">{k}</dt>
          <dd className="text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
