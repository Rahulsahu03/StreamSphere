'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Play, Sparkles, TrendingUp, Clock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ContentCard, ContentSummary } from '@/components/ContentCard';
import { CarouselSkeleton } from '@/components/Skeletons';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function HomePage() {
  const { user } = useAuth();
  const { data: recs, isLoading: recsLoading } = useQuery({
    queryKey: ['recommendations', user?.id],
    queryFn: () =>
      apiFetch<{
        strategy: string;
        isNewUserFallback: boolean;
        recommendations: ContentSummary[];
        popular: ContentSummary[];
        recentlyAdded: ContentSummary[];
      }>('/watch/recommendations'),
  });

  const { data: cont } = useQuery({
    queryKey: ['continue-watching', user?.id],
    queryFn: () => apiFetch<{ items: Array<{ id: string; positionSeconds: number; durationSeconds: number; content: ContentSummary }> }>('/watch/continue'),
    enabled: !!user,
  });

  const hero = recs?.recommendations?.[0] || recs?.popular?.[0];

  return (
    <AppShell>
      <div className="space-y-10">
        {hero && (
          <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-r from-[#0a0f1d] via-[#170f36] to-[#050811] p-8 sm:p-12">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-500/20 px-3 py-1 text-xs font-semibold text-purple-300 border border-purple-500/30">
                <Sparkles className="h-3.5 w-3.5" /> Featured Pick • {hero.requiredTier}
              </span>
              <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">{hero.title}</h1>
              <p className="text-sm text-slate-300 sm:text-base">
                {hero.releaseYear} • {hero.maturityRating} • {hero.type}
              </p>
              <div className="flex gap-3 pt-2">
                <Link
                  href={`/watch/${hero.id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300"
                >
                  <Play className="h-4 w-4 fill-current" /> Stream Now
                </Link>
                <Link
                  href={`/title/${hero.slug}`}
                  className="rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-2.5 text-sm font-semibold text-white hover:border-cyan-400"
                >
                  More Info
                </Link>
              </div>
            </div>
          </section>
        )}

        {cont && cont.items.length > 0 && (
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Clock className="h-5 w-5 text-cyan-400" /> Continue Watching
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {cont.items.map((item) => (
                <ContentCard key={item.id} item={item.content} />
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Sparkles className="h-5 w-5 text-purple-400" />
              {recs?.isNewUserFallback ? 'Recommended For You (Popular & New)' : 'Personalized For You'}
            </h2>
            {recs?.strategy && <span className="text-xs text-slate-400">Engine: {recs.strategy}</span>}
          </div>
          {recsLoading ? (
            <CarouselSkeleton />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {(recs?.recommendations || []).map((item) => (
                <ContentCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <TrendingUp className="h-5 w-5 text-cyan-400" /> Popular Now
          </h2>
          {recsLoading ? (
            <CarouselSkeleton />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {(recs?.popular || []).map((item) => (
                <ContentCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
