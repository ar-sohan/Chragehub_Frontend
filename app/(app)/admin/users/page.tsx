'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Pagination, Table, Td, Th } from '@/components/ui/data';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/layout';
import { Dialog, useToast } from '@/components/ui/overlay';
import { StatusTag, Tag } from '@/components/ui/status';
import { api, errorText } from '@/lib/api';
import { formatDateYear, relative } from '@/lib/format';
import { formData } from '@/lib/forms';
import { useSession } from '@/lib/session';
import type { Paginated, Role, User } from '@/lib/types';

const ROLE_NAME: Record<Role, string> = { DRIVER: 'Driver', GARAGE_OWNER: 'Garage owner', TECHNICIAN: 'Technician', ADMIN: 'Admin' };
const SKILL_NAME: Record<string, string> = {
  AC_CHARGERS: 'AC chargers',
  DC_FAST_CHARGERS: 'DC fast',
  ELECTRICAL: 'Electrical',
  NETWORKING: 'Networking',
  CIVIL: 'Civil',
  SAFETY_INSPECTION: 'Safety',
};

function AdminUsers() {
  const params = useSearchParams();
  const { user: me } = useSession();
  const [role, setRole] = useState(params.get('role') ?? '');
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [suspending, setSuspending] = useState<User | null>(null);
  const [creating, setCreating] = useState(false);
  const qc = useQueryClient();
  const toast = useToast();

  const list = useQuery({
    queryKey: ['admin-users', role, status, q, page],
    queryFn: () => api.get<Paginated<User>>('/admin/users', { role: role || undefined, status: status || undefined, q: q || undefined, page }),
    placeholderData: (prev) => prev,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['admin-users'] });
    void qc.invalidateQueries({ queryKey: ['admin-overview'] });
  };
  const change = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'suspend' | 'reactivate'; reason?: string }) =>
      api.post<User>(`/admin/users/${id}/${action}`, reason ? { reason } : {}),
    onSuccess: (u, { action }) => {
      toast(`${u.fullName} ${{ approve: 'approved', suspend: 'suspended', reactivate: 'reactivated' }[action]}`);
      setSuspending(null);
      refresh();
    },
    onError: (e) => toast(errorText(e), 'error'),
  });
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<User>('/admin/users', body),
    onSuccess: (u) => {
      toast(`Account created for ${u.fullName}`);
      setCreating(false);
      refresh();
    },
  });

  const submitCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = formData(e.currentTarget);
    const body: Record<string, unknown> = { fullName: v.fullName, email: v.email, phone: v.phone || undefined, password: v.password, role: v.role };
    if (v.role === 'TECHNICIAN') body.technician = { skills: ['ELECTRICAL'], experienceYears: 0 };
    create.mutate(body);
  };

  return (
    <>
      <PageHeader
        title="People"
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            Add account
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select aria-label="Role" className="w-44" value={role} onChange={(e) => (setRole(e.target.value), setPage(1))}>
          <option value="">Everyone</option>
          {Object.entries(ROLE_NAME).map(([v, l]) => (
            <option key={v} value={v}>
              {l}s
            </option>
          ))}
        </Select>
        <Select aria-label="Status" className="w-48" value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          <option value="">Any status</option>
          <option value="PENDING_APPROVAL">Awaiting approval</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </Select>
        <Input
          aria-label="Search people"
          placeholder="Name, email or phone"
          className="w-64"
          onKeyDown={(e) => e.key === 'Enter' && (setQ(e.currentTarget.value.trim()), setPage(1))}
        />
      </div>

      {list.isPending ? (
        <Skeleton className="h-60" />
      ) : list.isError ? (
        <ErrorState error={list.error} retry={() => void list.refetch()} />
      ) : !list.data.items.length ? (
        <EmptyState title="Nobody matches" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Person</Th>
              <Th>Role</Th>
              <Th>Details</Th>
              <Th>Status</Th>
              <Th>Joined</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((u) => (
              <tr key={u.id}>
                <Td>
                  <span className="font-semibold">{u.fullName}</span>
                  <span className="block text-xs text-ink-3">
                    {u.email}
                    {u.phone ? `, ${u.phone}` : ''}
                  </span>
                </Td>
                <Td>{ROLE_NAME[u.role]}</Td>
                <Td className="max-w-72">
                  {u.technicianProfile ? (
                    <span className="flex flex-wrap gap-1">
                      {u.technicianProfile.skills.map((s) => (
                        <Tag key={s} tone="neutral">
                          {SKILL_NAME[s] ?? s}
                        </Tag>
                      ))}
                      <span className="w-full text-xs text-ink-3">
                        {u.technicianProfile.experienceYears} yrs
                        {u.technicianProfile.certification ? `, ${u.technicianProfile.certification}` : ''}
                        {u.technicianProfile.serviceArea ? `, ${u.technicianProfile.serviceArea}` : ''}
                      </span>
                    </span>
                  ) : u.ownerProfile ? (
                    <span className="text-xs text-ink-2">
                      {u.ownerProfile.businessName ?? 'No business name'}
                      {u.ownerProfile.payoutMethod ? `, paid by ${u.ownerProfile.payoutMethod.toLowerCase()}` : ''}
                    </span>
                  ) : null}
                  {u.statusReason ? <span className="block text-xs text-fault">{u.statusReason}</span> : null}
                </Td>
                <Td>
                  <StatusTag status={u.status} />
                </Td>
                <Td className="text-ink-2">
                  {formatDateYear(u.createdAt)}
                  {u.lastLoginAt ? <span className="block text-xs text-ink-3">seen {relative(u.lastLoginAt)}</span> : null}
                </Td>
                <Td className="whitespace-nowrap text-right">
                  {u.id === me?.id ? (
                    <span className="text-xs text-ink-3">You</span>
                  ) : u.status === 'PENDING_APPROVAL' ? (
                    <Button size="sm" variant="charge" onClick={() => change.mutate({ id: u.id, action: 'approve' })}>
                      Approve
                    </Button>
                  ) : u.status === 'SUSPENDED' ? (
                    <Button size="sm" variant="secondary" onClick={() => change.mutate({ id: u.id, action: 'reactivate' })}>
                      Reactivate
                    </Button>
                  ) : (
                    <Button size="sm" variant="quiet" className="text-fault" onClick={() => setSuspending(u)}>
                      Suspend
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {list.data ? <Pagination page={page} pageCount={list.data.pageCount} onPage={setPage} /> : null}

      <Dialog
        open={suspending !== null}
        onClose={() => setSuspending(null)}
        title={`Suspend ${suspending?.fullName ?? ''}`}
        description="They are signed out everywhere at once and cannot sign in until reactivated."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!suspending) return;
            change.mutate({ id: suspending.id, action: 'suspend', reason: formData(e.currentTarget).reason });
          }}
          className="space-y-4"
        >
          <Field label="Reason, shown to them">{(p) => <Textarea {...p} name="reason" required minLength={3} />}</Field>
          <Button variant="danger" loading={change.isPending}>
            Suspend account
          </Button>
        </form>
      </Dialog>

      <Dialog open={creating} onClose={() => setCreating(false)} title="Add an account" description="Accounts you create are active straight away.">
        <form onSubmit={submitCreate} className="space-y-4">
          <Field label="Role">
            {(p) => (
              <Select {...p} name="role" defaultValue="ADMIN">
                {Object.entries(ROLE_NAME).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Full name">{(p) => <Input {...p} name="fullName" required />}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email">{(p) => <Input {...p} name="email" type="email" required />}</Field>
            <Field label="Mobile">{(p) => <Input {...p} name="phone" type="tel" />}</Field>
          </div>
          <Field label="Temporary password" hint="Ask them to change it after signing in.">
            {(p) => <Input {...p} name="password" type="text" required minLength={8} />}
          </Field>
          <FormError message={create.error ? errorText(create.error) : null} />
          <Button loading={create.isPending}>Create account</Button>
        </form>
      </Dialog>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <AdminUsers />
    </Suspense>
  );
}
