'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import Link from 'next/link';

import { BayPlate } from '@/components/ui/bay-plate';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { StatusTag } from '@/components/ui/status';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import type { Garage } from '@/lib/types';

export default function OwnerGaragesPage() {
  const q = useQuery({ queryKey: ['owner-garages'], queryFn: () => api.get<Garage[]>('/owner/garages') });
  return (
    <>
      <PageHeader
        title="Garages and bays"
        actions={
          <ButtonLink href="/owner/garages/new" icon={<Plus className="size-4" />}>
            Add a garage
          </ButtonLink>
        }
      />
      {q.isPending ? (
        <Skeleton className="h-60" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.length ? (
        <EmptyState
          title="List your first garage"
          body="Add the address, opening hours and each bay you want to rent out. An admin reviews new listings, usually within a day."
          action={<ButtonLink href="/owner/garages/new">Add a garage</ButtonLink>}
        />
      ) : (
        <ul className="space-y-3">
          {q.data.map((g) => (
            <li key={g.id}>
              <Link href={`/owner/garages/${g.id}`} className="block rounded-[var(--radius-lg)] border border-line bg-surface p-5 hover:border-ink-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-2xl font-semibold leading-tight">{g.name}</p>
                    <p className="text-sm text-ink-2">
                      {g.addressLine}, {g.area}
                    </p>
                  </div>
                  <StatusTag status={g.status} />
                </div>
                {g.status === 'REJECTED' || g.status === 'SUSPENDED' ? (
                  <p className="mt-3 text-sm text-fault">{g.reviewNote}</p>
                ) : g.status === 'DRAFT' ? (
                  <p className="mt-3 text-sm text-mark-ink">
                    {g.bays.length ? 'Ready to send for review.' : 'Add at least one bay, then send it for review.'}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {g.bays.map((b) => (
                    <BayPlate key={b.id} bay={b} size="sm" />
                  ))}
                  <span className="ml-1 text-sm text-ink-3">{plural(g.bays.length, 'bay')}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
