'use client';

import { Button } from '@/components/ui/button';

/** Last-resort boundary: something in a page threw while rendering. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-xl flex-col justify-center gap-4 px-6">
      <h1 className="text-4xl">This page hit a problem</h1>
      <p className="text-ink-2">
        Try again. If it keeps happening, tell support this code: <span className="num font-semibold">{error.digest ?? 'client'}</span>
      </p>
      <div>
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
