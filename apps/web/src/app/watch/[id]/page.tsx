'use client';

import { use } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { VideoPlayer } from '@/components/VideoPlayer';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const episodeId = searchParams.get('episodeId');
  const { user, loading: authLoading } = useAuth();

  const { data } = useQuery({
    queryKey: ['watch-content', id],
    queryFn: () => apiFetch<{ content: any }>(`/catalog/${id}`),
  });

  if (authLoading) {
    return <AppShell><div className="h-96 animate-pulse rounded-2xl bg-slate-900" /></AppShell>;
  }

  if (!user) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-slate-800 bg-[#0a0f1d] p-12 text-center space-y-4">
          <h1 className="text-2xl font-bold">Sign in required to stream</h1>
          <p className="text-sm text-slate-400">Playback requires an authenticated session and valid entitlement.</p>
          <Link href="/login" className="inline-block rounded-xl bg-cyan-400 px-6 py-2.5 text-sm font-bold text-slate-950">
            Sign In
          </Link>
        </div>
      </AppShell>
    );
  }

  const content = data?.content;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href={content ? `/title/${content.slug}` : '/home'} className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-cyan-400">
            <ArrowLeft className="h-4 w-4" /> Back to Details
          </Link>
        </div>

        <VideoPlayer
          contentId={id}
          episodeId={episodeId}
          title={content?.title || 'StreamSphere Player'}
          durationSeconds={content?.durationSeconds || 3600}
        />
      </div>
    </AppShell>
  );
}
