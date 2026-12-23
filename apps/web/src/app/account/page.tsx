'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function AccountSettingsPage() {
  const { user, toast } = useAuth();
  const qc = useQueryClient();

  const { data: notifs } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<{ notifications: any[] }>('/notifications'),
    enabled: !!user,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const cancelSub = useMutation({
    mutationFn: () => apiFetch('/subscriptions/cancel', { method: 'POST' }),
    onSuccess: () => toast('Subscription set to cancel at period end', 'info'),
    onError: (err: any) => toast(err?.message || 'Unable to cancel', 'error'),
  });

  return (
    <AppShell>
      <div className="space-y-8 max-w-4xl">
        <h1 className="text-2xl font-bold">Account Settings</h1>

        {user ? (
          <>
            <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-6 space-y-2">
              <h2 className="text-lg font-bold">Profile</h2>
              <p className="text-sm text-slate-300"><strong>Name:</strong> {user.displayName}</p>
              <p className="text-sm text-slate-300"><strong>Email:</strong> {user.email}</p>
              <p className="text-sm text-slate-300"><strong>Role:</strong> <span className="text-cyan-400">{user.role}</span></p>
              <div className="pt-3">
                <button
                  onClick={() => cancelSub.mutate()}
                  className="rounded-xl border border-rose-500/40 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950/40"
                >
                  Cancel Active Subscription at Period End
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-6 space-y-4">
              <h2 className="text-lg font-bold">In-App Notifications</h2>
              {!notifs?.notifications?.length ? (
                <p className="text-sm text-slate-400">No notifications.</p>
              ) : (
                <div className="space-y-3">
                  {notifs.notifications.map((n) => (
                    <div key={n.id} className={`flex items-start justify-between rounded-xl border p-3 ${n.isRead ? 'border-slate-800 bg-slate-900/40' : 'border-cyan-500/30 bg-cyan-950/20'}`}>
                      <div>
                        <p className="text-sm font-semibold text-white">{n.title}</p>
                        <p className="text-xs text-slate-300">{n.message}</p>
                      </div>
                      {!n.isRead && (
                        <button onClick={() => markRead.mutate(n.id)} className="text-xs font-semibold text-cyan-400 hover:underline">
                          Mark read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-slate-400">Sign in to manage your account settings.</p>
        )}
      </div>
    </AppShell>
  );
}
