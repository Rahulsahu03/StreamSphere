'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { ContentCard, ContentSummary } from '@/components/ContentCard';
import { CarouselSkeleton } from '@/components/Skeletons';
import { apiFetch } from '@/lib/api';

export default function BrowsePage() {
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [genre, setGenre] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const { data: cats } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ categories: Array<{ id: string; name: string; slug: string }> }>('/catalog/categories'),
  });
  const { data: genres } = useQuery({
    queryKey: ['genres'],
    queryFn: () => apiFetch<{ genres: Array<{ id: string; name: string; slug: string }> }>('/catalog/genres'),
  });

  const qs = new URLSearchParams({ page: String(page), limit: '12', sort });
  if (type) qs.set('type', type);
  if (category) qs.set('category', category);
  if (genre) qs.set('genre', genre);

  const { data, isLoading } = useQuery({
    queryKey: ['browse', type, category, genre, sort, page],
    queryFn: () => apiFetch<{ items: ContentSummary[]; pagination: { page: number; totalPages: number; total: number } }>(`/catalog?${qs.toString()}`),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">Browse Catalog</h1>
          <div className="flex flex-wrap gap-2">
            <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white">
              <option value="">All Types</option>
              <option value="MOVIE">Movies</option>
              <option value="SERIES">Series</option>
            </select>
            <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white">
              <option value="">All Categories</option>
              {(cats?.categories || []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select>
            <select value={genre} onChange={(e) => { setGenre(e.target.value); setPage(1); }} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white">
              <option value="">All Genres</option>
              {(genres?.genres || []).map((g) => <option key={g.id} value={g.slug}>{g.name}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white">
              <option value="newest">Newest</option>
              <option value="popular">Most Popular</option>
              <option value="title">A-Z</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <CarouselSkeleton />
        ) : data?.items.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-12 text-center text-slate-400">
            No titles match your filters.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {(data?.items || []).map((item) => <ContentCard key={item.id} item={item} />)}
          </div>
        )}

        {data && data.pagination.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs disabled:opacity-40">
              Previous
            </button>
            <span className="text-xs text-slate-400">Page {data.pagination.page} of {data.pagination.totalPages}</span>
            <button disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs disabled:opacity-40">
              Next
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
