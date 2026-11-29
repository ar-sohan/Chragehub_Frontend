'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { GarageForm, type GarageInput } from '@/components/owner/garage-form';
import { PageHeader } from '@/components/ui/layout';
import { api, errorText } from '@/lib/api';
import type { Garage } from '@/lib/types';

export default function NewGaragePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: (input: GarageInput) => api.post<Garage>('/owner/garages', input),
    onSuccess: (g) => {
      void qc.invalidateQueries({ queryKey: ['owner-garages'] });
      router.push(`/owner/garages/${g.id}?tab=bays&new=1`);
    },
  });
  return (
    <>
      <PageHeader
        title="List a garage"
        description="Start with where it is and when it's open. You add bays next, then send it for a quick review before drivers can book."
      />
      <div className="max-w-3xl">
        <GarageForm submitLabel="Save and add bays" busy={create.isPending} error={create.error ? errorText(create.error) : null} onSubmit={(i) => create.mutate(i)} />
      </div>
    </>
  );
}
