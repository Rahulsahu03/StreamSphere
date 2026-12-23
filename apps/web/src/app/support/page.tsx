'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function SubscriptionSupportPage() {
  const { toast } = useAuth();
  const qc = useQueryClient();

  const { data: subs } = useQuery({
    queryKey: ['support-subscribers'],
    queryFn: () => apiFetch<{ subscribers: any[] }>('/support/subscribers'),
  });
  const { data: reqs } = useQuery({
    queryKey: ['support-requests'],
    queryFn: () => apiFetch<{ requests: any[] }>('/support/requests'),
  });

  const actionMutation = useMutation({
    mutationFn: ({ userId, action }: { userId: string; action: string }) =>
      apiFetch(`/support/users/${userId}/action`, {
        method: 'POST',
        body: JSON.stringify({ action, reason: 'Authorized sandbox support action from dashboard', days: 14 }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['support-subscribers'] });
      toast('Support action applied', 'success');
    },
    onError: (err: any) => toast(err?.message || 'Action failed', 'error'),
  });

  return (
    <AppShell>
      <div className="space-y-8">
        <h1 className="text-2xl font-bold">Subscription Support Dashboard</h1>

        <section className="space-y-3">
          <h2 className="text-lg font-bold">Subscribers & Sandbox Actions</h2>
          {(subs?.subscribers || []).map((u) => {
            const sub = u.subscriptions?.[0];
            return (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0a0f1d] p-4 text-sm">
                <div>
                  <p className="font-semibold text-white">{u.displayName} <span className="text-xs text-slate-400">({u.email})</span></p>
                  <p className="text-xs text-slate-400">
                    Plan: <strong className="text-cyan-300">{sub?.plan?.name || 'None'}</strong> • Status: <strong>{sub?.status || 'N/A'}</strong> • Devices: {u._count?.devices ?? 0}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => actionMutation.mutate({ userId: u.id, action: 'SANDBOX_RENEW' })} className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950">
                    Sandbox Renew (+14d)
                  </button>
                  <button onClick={() => actionMutation.mutate({ userId: u.id, action: 'GRANT_COMP_ENTITLEMENT' })} className="rounded-lg border border-purple-500/40 px-3 py-1.5 text-xs font-semibold text-purple-300">
                    Grant Comp Premium
                  </button>
                  <button onClick={() => actionMutation.mutate({ userId: u.id, action: 'RESET_DEVICES' })} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300">
                    Reset Devices
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold">Open Support Requests</h2>
          {(reqs?.requests || []).map((r) => (
            <div key={r.id} className="rounded-xl border border-slate-800 bg-[#0a0f1d] p-4 text-sm">
              <p className="font-semibold text-white">{r.subject} <span className="text-xs text-cyan-400">({r.status})</span></p>
              <p className="mt-1 text-xs text-slate-300">{r.description}</p>
            </div>
          ))}
        </section>
      </div>
    </AppShell>
  );
}
