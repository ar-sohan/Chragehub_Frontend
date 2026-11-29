import { useId, type ComponentProps, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

const control =
  'rounded-[var(--radius-md)] border border-line-strong bg-surface px-3 text-ink ' +
  'placeholder:text-ink-3 hover:border-ink-2 focus:border-park focus:outline-none focus:ring-2 focus:ring-park/20 ' +
  'aria-[invalid=true]:border-fault disabled:bg-concrete disabled:text-ink-3';

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode;
}

/** Label + control + hint/error, wired for screen readers. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described })}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-fault">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, 'h-10', !className?.includes('w-') && 'w-full', className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(control, 'h-10 pr-8', !className?.includes(' w-') && !className?.startsWith('w-') && 'w-full', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(control, 'w-full min-h-24 py-2 leading-relaxed', className)} {...props} />;
}

export function Checkbox({ label, className, ...props }: ComponentProps<'input'> & { label: ReactNode }) {
  return (
    <label className={cn('inline-flex items-center gap-2 text-sm text-ink cursor-pointer', className)}>
      <input type="checkbox" className="size-4 accent-[var(--color-park)]" {...props} />
      {label}
    </label>
  );
}

/** Form-level error, e.g. "Email or password is incorrect". */
export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-[var(--radius-md)] border border-fault/30 bg-fault-soft px-3 py-2 text-sm text-fault">
      {message}
    </p>
  );
}
