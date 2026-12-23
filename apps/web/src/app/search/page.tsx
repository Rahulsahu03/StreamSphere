'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { ContentCard, ContentSummary } from '@/components/ContentCard';
import { CarouselSkeleton } from '@/components/Skeletons';
import { apiFetch } from '@/lib/api';

function SearchInner() {
  const params = useSearchParams();
  const q = params.get('q') || '';
  const { data, isLoading } = useQuery({
    queryKey: ['search', q],
    queryFn: () => apiFetch<{ items: ContentSummary[] }>(`/catalog?q=${encodeURIComponent(q)}&limit=30`),
    enabled: q.length > 0,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Search Results {q ? `for "${q}"` : ''}</h1>
      {isLoading ? (
        <CarouselSkeleton />
      ) : !q ? (
        <p className="text-slate-400">Type a keyword in the search bar above to find movies and series.</p>
      ) : data?.items.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-12 text-center text-slate-400">
          No titles found matching "{q}".
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {(data?.items || []).map((item) => <ContentCard key={item.id} item={item} />)}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <AppShell>
      <Suspense fallback={<CarouselSkeleton />}>
        <SearchInner />
      </Suspense>
    </AppShell>
  );
}
