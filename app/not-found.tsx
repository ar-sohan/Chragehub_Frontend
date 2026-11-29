import { Logo } from '@/components/brand';
import { ButtonLink } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-6">
      <Logo />
      <div>
        <p className="font-display text-7xl font-bold leading-none text-ink/15">404</p>
        <h1 className="mt-2 text-4xl">This bay doesn&apos;t exist</h1>
        <p className="mt-2 text-ink-2">The page may have moved, or the link is missing a part.</p>
      </div>
      <div className="flex gap-2">
        <ButtonLink href="/">Find a bay</ButtonLink>
        <ButtonLink href="/login" variant="secondary">
          Sign in
        </ButtonLink>
      </div>
    </main>
  );
}
