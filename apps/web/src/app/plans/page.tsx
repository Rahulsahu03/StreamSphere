'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function PlansPage() {
  const { user, refreshUser, toast } = useAuth();
  const qc = useQueryClient();

  const { data: plansData } = useQuery({
    queryKey: ['plans'],
    queryFn: () => apiFetch<{ plans: any[] }>('/subscriptions/plans'),
  });

  const { data: mySub } = useQuery({
    queryKey: ['my-subscription'],
    queryFn: () => apiFetch<{ subscription: any }>('/subscriptions/me'),
    enabled: !!user,
  });

  const subscribeMutation = useMutation({
    mutationFn: (planId: string) =>
      apiFetch('/subscriptions/subscribe', {
        method: 'POST',
        body: JSON.stringify({ planId, paymentMethodToken: 'sandbox_pm_visa' }),
      }),
    onSuccess: async () => {
      await refreshUser();
      qc.invalidateQueries({ queryKey: ['my-subscription'] });
      toast('Sandbox subscription activated!', 'success');
    },
    onError: (err: any) => toast(err?.message || 'Subscription failed', 'error'),
  });

  return (
    <AppShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold">Subscription Plans</h1>
          <p className="mt-1 text-sm text-slate-400">Sandbox billing mode — no real payments are processed.</p>
        </div>

        {mySub?.subscription && (
          <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-4 text-sm">
            Current Plan: <strong className="text-cyan-300">{mySub.subscription.plan?.name}</strong> • Status:{' '}
            <strong className="text-white">{mySub.subscription.status}</strong> • Period End:{' '}
            {new Date(mySub.subscription.currentPeriodEnd).toLocaleDateString()}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-3">
          {(plansData?.plans || []).map((plan) => {
            const isCurrent = mySub?.subscription?.planId === plan.id && mySub?.subscription?.status === 'ACTIVE';
            return (
              <div key={plan.id} className={`flex flex-col justify-between rounded-2xl border p-6 ${plan.tier === 'PREMIUM' ? 'border-purple-500/60 bg-gradient-to-b from-[#130d2e] to-[#0a0f1d]' : 'border-slate-800 bg-[#0a0f1d]'}`}>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">{plan.tier}</span>
                  <h2 className="mt-1 text-2xl font-black text-white">{plan.name}</h2>
                  <p className="mt-2 text-3xl font-extrabold text-white">
                    ${(plan.priceCents / 100).toFixed(2)}
                    <span className="text-sm font-normal text-slate-400"> / mo</span>
                  </p>
                  <p className="mt-3 text-sm text-slate-300">{plan.description}</p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-300">
                    {(plan.features || []).map((f: string) => (
                      <li key={f} className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0" /> {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  disabled={!user || isCurrent || subscribeMutation.isPending}
                  onClick={() => subscribeMutation.mutate(plan.id)}
                  className="mt-6 w-full rounded-xl bg-gradient-to-r from-purple-600 to-cyan-400 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
                >
                  {isCurrent ? 'Current Active Plan' : user ? 'Activate Sandbox Plan' : 'Sign in to Subscribe'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
