'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function PlaylistsPage() {
  const { toast } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['my-playlists'],
    queryFn: () => apiFetch<{ playlists: any[] }>('/playlists'),
  });

  const createMutation = useMutation({
    mutationFn: () => apiFetch('/playlists', { method: 'POST', body: JSON.stringify({ name, description }) }),
    onSuccess: () => {
      setName('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['my-playlists'] });
      toast('Playlist created', 'success');
    },
    onError: (err: any) => toast(err?.message || 'Failed to create playlist', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/playlists/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-playlists'] });
      toast('Playlist deleted', 'info');
    },
  });

  return (
    <AppShell>
      <div className="space-y-8">
        <h1 className="text-2xl font-bold">My Playlists</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) createMutation.mutate();
          }}
          className="flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-[#0a0f1d] p-4"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 min-w-[200px] rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white"
            required
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description..."
            className="flex-1 min-w-[200px] rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white"
          />
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950">
            <Plus className="h-4 w-4" /> Create Playlist
          </button>
        </form>

        {isLoading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-slate-900" />
        ) : (
          <div className="space-y-4">
            {(data?.playlists || []).map((pl) => (
              <div key={pl.id} className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-white">{pl.name}</h2>
                    {pl.description && <p className="text-sm text-slate-400">{pl.description}</p>}
                  </div>
                  <button onClick={() => deleteMutation.mutate(pl.id)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-rose-400" aria-label="Delete playlist">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  {pl.items?.length === 0 ? (
                    <span className="text-xs text-slate-500">No titles yet. Add from any title details page.</span>
                  ) : (
                    pl.items?.map((it: any) => (
                      <Link key={it.id} href={`/title/${it.content.slug}`} className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-cyan-300 hover:border-cyan-400">
                        {it.content.title}
                      </Link>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
