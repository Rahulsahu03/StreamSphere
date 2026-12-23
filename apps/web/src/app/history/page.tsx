'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function WatchHistoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['watch-history'],
    queryFn: () => apiFetch<{ items: Array<{ id: string; watchedSeconds: number; completed: boolean; watchedAt: string; content: { id: string; title: string; slug: string; type: string } }> }>('/watch/history'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Watch History</h1>
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-slate-900" />
        ) : !data?.items?.length ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-12 text-center text-slate-400">No watch history recorded yet.</div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0a0f1d]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900/60 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Watched</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.items.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/title/${h.content.slug}`} className="text-cyan-300 hover:underline">{h.content.title}</Link>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{h.content.type}</td>
                    <td className="px-4 py-3 text-slate-300">{Math.round(h.watchedSeconds / 60)}m</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs ${h.completed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>
                        {h.completed ? 'Completed' : 'In Progress'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{new Date(h.watchedAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
