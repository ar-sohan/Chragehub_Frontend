'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';

import { useToast } from '@/components/ui/overlay';
import { api } from './api';
import { useSession } from './session';
import type { Notification } from './types';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:3000';

/** Which cached screens a notification makes stale. */
const AFFECTS: Array<[prefix: string, keys: string[]]> = [
  ['booking.', ['bookings', 'booking', 'owner-overview', 'availability']],
  ['payment.', ['payments', 'booking', 'bookings', 'admin-payments', 'admin-overview']],
  ['earning.', ['earnings', 'ledger', 'owner-overview']],
  ['payout.', ['payouts', 'earnings', 'admin-payouts']],
  ['garage.', ['owner-garages', 'owner-garage', 'admin-garages', 'admin-overview']],
  ['ticket.', ['tickets', 'ticket', 'board', 'admin-overview']],
  ['technician.', ['admin-users', 'admin-overview']],
  ['account.', ['me']],
];

/**
 * One socket per signed-in tab. It authenticates with a one-minute ticket
 * (fetched again on every reconnect), shows incoming notifications as toasts
 * and refreshes whatever screens they affect, so lists update live.
 */
export function RealtimeBridge() {
  const { user } = useSession();
  const qc = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    if (!user) return;
    let socket: Socket | null = io(`${SOCKET_URL}/realtime`, {
      transports: ['websocket'],
      auth: (cb) => {
        api
          .get<{ ticket: string }>('/auth/socket-ticket')
          .then(({ ticket }) => cb({ ticket }))
          .catch(() => cb({}));
      },
    });

    socket.on('notification', (n: Notification) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      for (const [prefix, keys] of AFFECTS) {
        if (n.type.startsWith(prefix)) keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      }
      toast(n.title, n.type.includes('fail') || n.type.includes('reject') ? 'error' : 'info');
    });

    socket.on('availability.changed', ({ garageId }: { garageId: string }) => {
      qc.invalidateQueries({ queryKey: ['availability', garageId] });
      qc.invalidateQueries({ queryKey: ['garage-search'] });
    });

    return () => {
      socket?.disconnect();
      socket = null;
    };
  }, [user, qc, toast]);

  return null;
}
