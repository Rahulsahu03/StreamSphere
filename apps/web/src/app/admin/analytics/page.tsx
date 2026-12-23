'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AnalyticsDashboardPage() {
  const { data } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => apiFetch<{ platform: any; viewing: any }>('/admin/analytics'),
  });

  const p = data?.platform || {};
  const v = data?.viewing || {};

  return (
    <AppShell>
      <div className="space-y-8">
        <h1 className="text-2xl font-bold">Platform & Viewing Analytics</h1>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Total Users', value: p.totalUsers ?? 0 },
            { label: 'Published Titles', value: p.totalContent ?? 0 },
            { label: 'Active Subscriptions', value: p.activeSubscriptions ?? 0 },
            { label: 'Active Streams', value: p.activeStreams ?? 0 },
            { label: 'Failed Jobs', value: p.failedJobs ?? 0 },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-5">
              <p className="text-xs uppercase tracking-wider text-slate-400">{stat.label}</p>
              <p className="mt-2 text-3xl font-black text-cyan-300">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-6 space-y-4">
          <h2 className="text-lg font-bold">Python FastAPI Viewing Analytics</h2>
          <div className="grid gap-4 sm:grid-cols-3 text-sm">
            <div><span className="text-slate-400">Watch Events:</span> <strong className="text-white">{v.total_watch_events ?? 0}</strong></div>
            <div><span className="text-slate-400">Avg Watch Duration:</span> <strong className="text-white">{Math.round((v.average_watch_seconds ?? 0) / 60)} min</strong></div>
            <div><span className="text-slate-400">Completion Rate:</span> <strong className="text-cyan-300">{((v.overall_completion_rate ?? 0) * 100).toFixed(1)}%</strong></div>
          </div>

          <div className="space-y-2 pt-2">
            {(v.category_popularity || []).map((c: any) => (
              <div key={c.category} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-2 text-sm">
                <span className="font-medium text-white">{c.category}</span>
                <span className="text-xs text-slate-400">{c.watch_events} events • {(c.completion_rate * 100).toFixed(0)}% completion</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
