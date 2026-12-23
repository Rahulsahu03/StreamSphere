'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { ContentCard, ContentSummary } from '@/components/ContentCard';
import { apiFetch } from '@/lib/api';

export default function CategoriesPage() {
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const { data: cats } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ categories: Array<{ id: string; name: string; slug: string }> }>('/catalog/categories'),
  });
  const { data: genres } = useQuery({
    queryKey: ['genres'],
    queryFn: () => apiFetch<{ genres: Array<{ id: string; name: string; slug: string }> }>('/catalog/genres'),
  });
  const { data: items } = useQuery({
    queryKey: ['cat-items', selectedSlug],
    queryFn: () => apiFetch<{ items: ContentSummary[] }>(`/catalog?limit=24${selectedSlug ? `&category=${selectedSlug}` : ''}`),
  });

  return (
    <AppShell>
      <div className="space-y-8">
        <h1 className="text-2xl font-bold">Categories & Genres</h1>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setSelectedSlug('')} className={`rounded-full px-4 py-1.5 text-xs font-semibold border ${!selectedSlug ? 'bg-cyan-400 text-slate-950 border-cyan-400' : 'border-slate-700 text-slate-300'}`}>
            All
          </button>
          {(cats?.categories || []).map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedSlug(c.slug)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold border ${selectedSlug === c.slug ? 'bg-cyan-400 text-slate-950 border-cyan-400' : 'border-slate-700 text-slate-300 hover:border-cyan-400'}`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {(genres?.genres || []).map((g) => (
            <span key={g.id} className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-3 py-1 text-xs text-purple-200">
              #{g.name}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {(items?.items || []).map((item) => <ContentCard key={item.id} item={item} />)}
        </div>
      </div>
    </AppShell>
  );
}
