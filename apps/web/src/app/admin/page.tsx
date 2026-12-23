'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function AdminDashboardPage() {
  const { toast } = useAuth();
  const qc = useQueryClient();

  const { data: usersData } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetch<{ users: any[] }>('/admin/users'),
  });
  const { data: settingsData } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiFetch<{ settings: any[] }>('/admin/settings'),
  });

  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      apiFetch(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify({ role }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      toast('User role updated', 'success');
    },
  });

  return (
    <AppShell>
      <div className="space-y-8">
        <h1 className="text-2xl font-bold">Platform Administration</h1>

        <section className="space-y-3">
          <h2 className="text-lg font-bold">Users & Role Management</h2>
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0a0f1d]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900/60 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(usersData?.users || []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-white">{u.displayName}</td>
                    <td className="px-4 py-3 text-slate-300">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        onChange={(e) => updateRole.mutate({ id: u.id, role: e.target.value })}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-cyan-300"
                      >
                        <option value="VIEWER">VIEWER</option>
                        <option value="CONTENT_EDITOR">CONTENT_EDITOR</option>
                        <option value="MEDIA_OPS">MEDIA_OPS</option>
                        <option value="SUBSCRIPTION_SUPPORT">SUBSCRIPTION_SUPPORT</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs">{u.isActive ? 'Active' : 'Inactive'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold">Platform Settings</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(settingsData?.settings || []).map((s) => (
              <div key={s.key} className="rounded-xl border border-slate-800 bg-[#0a0f1d] p-4">
                <p className="text-xs font-mono text-cyan-400">{s.key}</p>
                <p className="mt-1 text-sm font-semibold text-white">{JSON.stringify(s.value)}</p>
                {s.description && <p className="mt-1 text-xs text-slate-400">{s.description}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
