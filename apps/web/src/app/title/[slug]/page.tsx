'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Play, Plus, Check } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function ContentDetailsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { user, toast } = useAuth();
  const [added, setAdded] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['content-detail', slug],
    queryFn: () => apiFetch<{ content: any }>(`/catalog/${slug}`),
  });

  const { data: playlists } = useQuery({
    queryKey: ['my-playlists'],
    queryFn: () => apiFetch<{ playlists: Array<{ id: string; name: string }> }>('/playlists'),
    enabled: !!user,
  });

  const addMutation = useMutation({
    mutationFn: async (playlistId: string) =>
      apiFetch(`/playlists/${playlistId}/items`, {
        method: 'POST',
        body: JSON.stringify({ contentId: data?.content?.id }),
      }),
    onSuccess: () => {
      setAdded(true);
      toast('Added to playlist', 'success');
    },
    onError: (err: any) => toast(err?.message || 'Failed to add to playlist', 'error'),
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="h-96 animate-pulse rounded-2xl bg-slate-900" />
      </AppShell>
    );
  }

  const c = data?.content;
  if (!c) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-slate-800 p-12 text-center text-slate-400">Title not found.</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-[#0a0f1d] p-8 sm:p-12">
          <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
            <img
              src={c.posterUrl || `/api/v1/artwork/${c.slug}?type=poster`}
              alt={c.title}
              className="w-full rounded-2xl border border-slate-800 object-cover shadow-2xl"
            />
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-cyan-500/20 px-3 py-1 text-cyan-300 border border-cyan-500/30">{c.requiredTier}</span>
                <span className="rounded-full bg-slate-800 px-3 py-1 text-slate-300">{c.releaseYear}</span>
                <span className="rounded-full bg-slate-800 px-3 py-1 text-slate-300">{c.maturityRating}</span>
                <span className="rounded-full bg-slate-800 px-3 py-1 text-slate-300">{c.type}</span>
              </div>

              <h1 className="text-3xl font-black sm:text-5xl">{c.title}</h1>
              <p className="max-w-2xl text-slate-300 leading-relaxed">{c.synopsis}</p>

              {c.metadata && (
                <div className="text-sm text-slate-400 space-y-1">
                  {c.metadata.director && <p><strong className="text-slate-200">Director:</strong> {c.metadata.director}</p>}
                  {c.metadata.cast?.length > 0 && <p><strong className="text-slate-200">Cast:</strong> {c.metadata.cast.join(', ')}</p>}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={`/watch/${c.id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300"
                >
                  <Play className="h-4 w-4 fill-current" /> Play Now
                </Link>

                {user && playlists?.playlists?.[0] && (
                  <button
                    onClick={() => addMutation.mutate(playlists.playlists[0].id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:border-purple-400"
                  >
                    {added ? <Check className="h-4 w-4 text-emerald-400" /> : <Plus className="h-4 w-4" />}
                    {added ? 'In Playlist' : `Add to ${playlists.playlists[0].name}`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {c.episodes?.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold">Episodes</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {c.episodes.map((ep: any) => (
                <Link
                  key={ep.id}
                  href={`/watch/${c.id}?episodeId=${ep.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0a0f1d] p-4 hover:border-cyan-400"
                >
                  <div>
                    <p className="text-xs font-semibold text-cyan-400">S{ep.seasonNumber} • E{ep.episodeNumber}</p>
                    <p className="mt-1 font-semibold text-white">{ep.title}</p>
                  </div>
                  <Play className="h-5 w-5 text-slate-400" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
