'use client';

import { useQuery } from '@tanstack/react-query';

import { Bars, Figure } from '@/components/ui/data';
import { ErrorState, PageHeader, Panel, Skeleton } from '@/components/ui/layout';
import { api } from '@/lib/api';
import { bdt, formatTime } from '@/lib/format';
import type { AdminOverview } from '@/lib/types';

const ROLE_NAME = { DRIVER: 'Drivers', GARAGE_OWNER: 'Garage owners', TECHNICIAN: 'Technicians', ADMIN: 'Admins' } as const;

export default function AdminOverviewPage() {
  const q = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => api.get<AdminOverview>('/admin/overview'),
    refetchInterval: 60_000,
  });
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError) return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const d = q.data;
  const queues = d.queues;
  const waiting =
    queues.payments_to_verify + queues.refunds_pending + queues.payouts_requested + queues.garages_to_review + queues.technicians_to_approve;

  const roles = (Object.keys(ROLE_NAME) as Array<keyof typeof ROLE_NAME>).map((role) => ({
    role,
    total: d.users.filter((u) => u.role === role).reduce((s, u) => s + u.count, 0),
    pending: d.users.find((u) => u.role === role && u.status === 'PENDING_APPROVAL')?.count ?? 0,
    suspended: d.users.find((u) => u.role === role && u.status === 'SUSPENDED')?.count ?? 0,
  }));

  return (
    <>
      <PageHeader
        title="Overview"
        description={waiting ? `${waiting} things are waiting on an admin.` : 'Nothing is waiting on an admin right now.'}
      />

      <h2 className="mb-3 text-xl">Waiting on you</h2>
      <div className="mb-10 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        <Figure value={queues.payments_to_verify} label="bKash/Nagad payments to verify" href="/admin/payments" tone={queues.payments_to_verify ? 'mark' : undefined} />
        <Figure value={queues.refunds_pending} label="Refunds to send" href="/admin/payments?tab=refunds" tone={queues.refunds_pending ? 'mark' : undefined} />
        <Figure value={queues.payouts_requested} label="Owner payouts to send" href="/admin/payouts" tone={queues.payouts_requested ? 'mark' : undefined} />
        <Figure value={queues.garages_to_review} label="Garages to review" href="/admin/garages" tone={queues.garages_to_review ? 'mark' : undefined} />
        <Figure value={queues.technicians_to_approve} label="Technicians to approve" href="/admin/users?status=PENDING_APPROVAL" tone={queues.technicians_to_approve ? 'mark' : undefined} />
        <Figure value={queues.payments_to_reconcile} label="Card payments to reconcile" href="/admin/payments?tab=reconcile" />
        <Figure value={queues.tickets_unassigned} label="Repairs with no technician" href="/admin/maintenance" tone={queues.tickets_unassigned ? 'mark' : undefined} />
        <Figure value={queues.bays_out_of_service} label="Bays out of service" href="/admin/maintenance" tone={queues.bays_out_of_service ? 'fault' : undefined} />
      </div>

      <h2 className="mb-3 text-xl">Last 30 days</h2>
      <div className="mb-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Figure value={bdt(d.last30Days.gmv_30d)} label="Paid by drivers, after refunds" />
        <Figure value={bdt(d.last30Days.fees_30d)} label="Platform fees" />
        <Figure value={d.last30Days.paid_bookings_30d} label="Paid bookings" />
        <Figure value={`${d.last30Days.cancelled_30d} / ${d.last30Days.no_shows_30d}`} label="Cancelled / no-shows" />
      </div>

      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        <Panel title="Bookings per day">
          <Bars data={d.daily.map((x) => ({ label: x.day.slice(5), value: x.bookings }))} />
        </Panel>
        <Panel title="Booking value per day">
          <Bars data={d.daily.map((x) => ({ label: x.day.slice(5), value: x.revenue }))} format={bdt} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="People" bodyClassName="p-0">
          <table className="w-full text-sm">
            <tbody>
              {roles.map((r) => (
                <tr key={r.role} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-semibold">{ROLE_NAME[r.role]}</td>
                  <td className="num px-5 py-3 text-right">{r.total}</td>
                  <td className="px-5 py-3 text-right text-ink-3">
                    {r.pending ? `${r.pending} pending` : ''}
                    {r.pending && r.suspended ? ', ' : ''}
                    {r.suspended ? `${r.suspended} suspended` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel title="Garages" bodyClassName="p-0">
          <table className="w-full text-sm">
            <tbody>
              {[
                ['ACTIVE', 'Live'],
                ['PENDING_REVIEW', 'In review'],
                ['DRAFT', 'Drafts'],
                ['REJECTED', 'Sent back'],
                ['SUSPENDED', 'Suspended'],
              ].map(([k, label]) => (
                <tr key={k} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-semibold">{label}</td>
                  <td className="num px-5 py-3 text-right">{d.garages[k] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
      <p className="mt-6 text-xs text-ink-3">Figures refresh every minute. Last updated {formatTime(d.generatedAt)}.</p>
    </>
  );
}
