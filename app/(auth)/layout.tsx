import { Logo } from '@/components/brand';

/**
 * Sign-in pages: the form on concrete, and a side panel painted like a
 * loading bay (asphalt with yellow hatching) on wide screens.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Logo />
        <div className="flex flex-1 items-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
      <aside className="relative hidden overflow-hidden bg-ink text-white lg:flex lg:flex-col lg:justify-end">
        <div className="space-y-3 px-10 pb-40">
          <p className="font-display text-3xl font-semibold leading-tight">
            Parking and charging bays across Dhaka, booked by the hour.
          </p>
          <p className="max-w-sm text-white/70">
            Garages list their space, drivers reserve a slot, technicians keep the chargers running.
          </p>
        </div>
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-28 border-t-4 border-mark"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, var(--color-mark) 0 14px, transparent 14px 34px)',
            opacity: 0.9,
          }}
        />
      </aside>
    </div>
  );
}
