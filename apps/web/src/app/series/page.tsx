'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { ContentCard, ContentSummary } from '@/components/ContentCard';
import { CarouselSkeleton } from '@/components/Skeletons';
import { apiFetch } from '@/lib/api';

export default function SeriesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['series'],
    queryFn: () => apiFetch<{ items: ContentSummary[] }>('/catalog?type=SERIES&limit=50'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Series</h1>
        {isLoading ? <CarouselSkeleton /> : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {(data?.items || []).map((item) => <ContentCard key={item.id} item={item} />)}
          </div>
        )}
      </div>
    </AppShell>
  );
}
