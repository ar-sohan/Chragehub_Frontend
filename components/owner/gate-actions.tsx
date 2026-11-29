'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/overlay';
import { api, errorText } from '@/lib/api';
import type { Booking } from '@/lib/types';
import { useNow } from '@/lib/use-now';

/** Check-in/out buttons right in the list: the guard at the gate uses this screen. */
export function GateActions({ booking }: { booking: Booking }) {
  const qc = useQueryClient();
  const toast = useToast();
  const act = useMutation({
    mutationFn: (what: 'check-in' | 'check-out') => api.post(`/bookings/${booking.id}/${what}`),
    onSuccess: (_, what) => {
      toast(what === 'check-in' ? `${booking.reference} checked in` : `${booking.reference} checked out`);
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      void qc.invalidateQueries({ queryKey: ['owner-overview'] });
    },
    onError: (err) => toast(errorText(err), 'error'),
  });
  const now = useNow();
  if (booking.status === 'CONFIRMED' && now >= new Date(booking.startsAt).getTime() - 15 * 60_000) {
    return (
      <Button size="sm" loading={act.isPending} onClick={() => act.mutate('check-in')}>
        Check in
      </Button>
    );
  }
  if (booking.status === 'CHECKED_IN') {
    return (
      <Button size="sm" variant="secondary" loading={act.isPending} onClick={() => act.mutate('check-out')}>
        Check out
      </Button>
    );
  }
  return null;
}

