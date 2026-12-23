'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function ContentStudioPage() {
  const { toast } = useAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [type, setType] = useState<'MOVIE' | 'SERIES'>('MOVIE');
  const [requiredTier, setRequiredTier] = useState<'FREE' | 'STANDARD' | 'PREMIUM'>('STANDARD');
  const [categoryId, setCategoryId] = useState('');
  const [genreId, setGenreId] = useState('');

  const { data: catalog } = useQuery({
    queryKey: ['studio-catalog'],
    queryFn: () => apiFetch<{ items: any[] }>('/catalog?includeUnpublished=true&limit=50'),
  });
  const { data: cats } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ categories: Array<{ id: string; name: string }> }>('/catalog/categories'),
  });
  const { data: genres } = useQuery({
    queryKey: ['genres'],
    queryFn: () => apiFetch<{ genres: Array<{ id: string; name: string }> }>('/catalog/genres'),
  });

  const createContent = useMutation({
    mutationFn: () =>
      apiFetch('/catalog', {
        method: 'POST',
        body: JSON.stringify({
          title,
          synopsis,
          type,
          releaseYear: 2025,
          maturityRating: 'PG-13',
          durationSeconds: 5400,
          requiredTier,
          categoryId: categoryId || cats?.categories?.[0]?.id,
          genreIds: [genreId || genres?.genres?.[0]?.id],
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setSynopsis('');
      qc.invalidateQueries({ queryKey: ['studio-catalog'] });
      toast('Content draft created', 'success');
    },
    onError: (err: any) => toast(err?.message || 'Failed to create content', 'error'),
  });

  const togglePublish = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'publish' | 'unpublish' }) =>
      apiFetch(`/catalog/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['studio-catalog'] });
      toast('Catalog status updated', 'success');
    },
  });

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Content Editor Studio</h1>
          <Link href="/studio/upload" className="rounded-xl bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-500">
            Go to Media Upload →
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            createContent.mutate();
          }}
          className="grid gap-4 rounded-2xl border border-slate-800 bg-[#0a0f1d] p-6 sm:grid-cols-2"
        >
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white" required />
          <div className="flex gap-2">
            <select value={type} onChange={(e) => setType(e.target.value as any)} className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">
              <option value="MOVIE">Movie</option>
              <option value="SERIES">Series</option>
            </select>
            <select value={requiredTier} onChange={(e) => setRequiredTier(e.target.value as any)} className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">
              <option value="FREE">Free</option>
              <option value="STANDARD">Standard</option>
              <option value="PREMIUM">Premium</option>
            </select>
          </div>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">
            {(cats?.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={genreId} onChange={(e) => setGenreId(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">
            {(genres?.genres || []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <textarea value={synopsis} onChange={(e) => setSynopsis(e.target.value)} placeholder="Synopsis (min 10 chars)..." className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white" rows={2} required />
          <button type="submit" className="sm:col-span-2 rounded-xl bg-cyan-400 py-2.5 text-sm font-bold text-slate-950">
            Create Draft Title
          </button>
        </form>

        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0a0f1d]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-900/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(catalog?.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-medium text-white">{item.title}</td>
                  <td className="px-4 py-3 text-slate-400">{item.type}</td>
                  <td className="px-4 py-3 text-cyan-300">{item.requiredTier}</td>
                  <td className="px-4 py-3">{item.status}</td>
                  <td className="px-4 py-3">
                    {item.status === 'PUBLISHED' ? (
                      <button onClick={() => togglePublish.mutate({ id: item.id, action: 'unpublish' })} className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:border-amber-400">
                        Unpublish
                      </button>
                    ) : (
                      <button onClick={() => togglePublish.mutate({ id: item.id, action: 'publish' })} className="rounded-lg bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 border border-emerald-500/30">
                        Publish
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
