'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Play, ShieldCheck, Sparkles, Tv } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ContentCard, ContentSummary } from '@/components/ContentCard';
import { CarouselSkeleton } from '@/components/Skeletons';

export default function LandingPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['landing-catalog'],
    queryFn: () => apiFetch<{ items: ContentSummary[] }>('/catalog?limit=12&sort=popular'),
  });

  const featured = data?.items?.[0];

  return (
    <div className="min-h-screen bg-[#050811] text-white">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-cyan-400 text-slate-950">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="bg-gradient-to-r from-white via-cyan-200 to-purple-300 bg-clip-text text-transparent">
            StreamSphere
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/browse" className="text-sm font-medium text-slate-300 hover:text-cyan-300">
            Browse Catalog
          </Link>
          <Link href="/plans" className="text-sm font-medium text-slate-300 hover:text-cyan-300">
            Plans
          </Link>
          <Link href="/login" className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold hover:border-cyan-400">
            Sign In
          </Link>
          <Link href="/register" className="rounded-xl bg-gradient-to-r from-purple-600 to-cyan-400 px-4 py-2 text-sm font-bold text-slate-950">
            Start Free
          </Link>
        </div>
      </header>

      <section className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-br from-[#0b1124] via-[#130d2e] to-[#050811] px-8 py-16 sm:px-14 sm:py-24">
        <div className="max-w-2xl space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
            <ShieldCheck className="h-4 w-4" /> Protected HLS Streaming • 1080p • Multi-Role OTT
          </span>
          <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
            Cinema-Grade Streaming.{' '}
            <span className="bg-gradient-to-r from-cyan-300 to-purple-400 bg-clip-text text-transparent">
              Zero Compromise.
            </span>
          </h1>
          <p className="text-base text-slate-300 sm:text-lg">
            Discover StreamSphere Originals, series, and documentaries with server-enforced playback entitlements,
            real-time progress sync, and deterministic personalized recommendations.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link
              href={featured ? `/title/${featured.slug}` : '/browse'}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 hover:bg-cyan-300"
            >
              <Play className="h-4 w-4 fill-current" /> Watch Featured
            </Link>
            <Link
              href="/home"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-6 py-3 text-sm font-semibold text-white hover:border-purple-400"
            >
              <Tv className="h-4 w-4" /> Explore Platform
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Trending on StreamSphere</h2>
          <Link href="/browse" className="text-sm font-semibold text-cyan-400 hover:underline">
            View all titles →
          </Link>
        </div>
        {isLoading ? (
          <CarouselSkeleton />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {(data?.items || []).map((item) => (
              <ContentCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
