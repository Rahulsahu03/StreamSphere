'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { ContentCard, ContentSummary } from '@/components/ContentCard';
import { apiFetch } from '@/lib/api';

export default function ContinueWatchingPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['continue-watching-page'],
    queryFn: () => apiFetch<{ items: Array<{ id: string; positionSeconds: number; durationSeconds: number; content: ContentSummary }> }>('/watch/continue'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Continue Watching</h1>
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-slate-900" />
        ) : !data?.items?.length ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-12 text-center text-slate-400">
            No in-progress titles yet. Start watching something from Browse!
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {data.items.map((item) => (
              <div key={item.id} className="space-y-1.5">
                <ContentCard item={item.content} />
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-cyan-400"
                    style={{ width: `${Math.min(100, Math.round((item.positionSeconds / Math.max(1, item.durationSeconds)) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
