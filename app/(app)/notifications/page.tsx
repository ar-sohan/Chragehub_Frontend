'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { notificationHref } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import { Pagination, Tabs } from '@/components/ui/data';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import type { Notification, Paginated } from '@/lib/types';

export default function NotificationsPage() {
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const router = useRouter();
  const q = useQuery({
    queryKey: ['notifications', 'page', tab, page],
    queryFn: () => api.get<Paginated<Notification>>('/notifications', { page, unread: tab === 'unread' || undefined }),
  });
  const readAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const open = async (n: Notification) => {
    if (!n.readAt) await api.patch(`/notifications/${n.id}/read`, {}).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ['notifications'] });
    const href = notificationHref(n);
    if (href) router.push(href);
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          <Button variant="secondary" onClick={() => readAll.mutate()} loading={readAll.isPending}>
            Mark all read
          </Button>
        }
      />
      <Tabs
        value={tab}
        onChange={(t) => {
          setTab(t);
          setPage(1);
        }}
        items={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: 'Unread' },
        ]}
      />
      {q.isPending ? (
        <Skeleton className="h-48" />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState title={tab === 'unread' ? 'All caught up' : 'No notifications yet'} />
      ) : (
        <ul className="divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
          {q.data.items.map((n) => (
            <li key={n.id}>
              <button onClick={() => void open(n)} className="flex w-full gap-4 px-5 py-4 text-left hover:bg-concrete/50">
                <span aria-hidden className={cn('mt-2 size-2 shrink-0 rounded-full', n.readAt ? 'bg-line' : 'bg-park')} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{n.title}</span>
                  <span className="block text-ink-2">{n.body}</span>
                </span>
                <span className="num shrink-0 text-sm text-ink-3">{formatDateTime(n.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.data ? <Pagination page={page} pageCount={q.data.pageCount} onPage={setPage} /> : null}
    </>
  );
}
