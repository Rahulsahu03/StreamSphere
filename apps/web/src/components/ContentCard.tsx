'use client';

import Link from 'next/link';
import { Play, Info } from 'lucide-react';

export interface ContentSummary {
  id: string;
  title: string;
  slug: string;
  type: 'MOVIE' | 'SERIES';
  releaseYear: number;
  maturityRating: string;
  durationSeconds: number;
  requiredTier: 'FREE' | 'STANDARD' | 'PREMIUM';
  posterUrl?: string | null;
  backdropUrl?: string | null;
  category?: { name: string; slug: string };
  genres?: Array<{ id: string; name: string; slug: string }>;
  reasons?: string[];
}

const TIER_STYLES: Record<string, string> = {
  FREE: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  STANDARD: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  PREMIUM: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
};

export function ContentCard({ item }: { item: ContentSummary }) {
  const poster = item.posterUrl || `/api/v1/artwork/${item.slug}?type=poster`;
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-800/80 bg-[#0a0f1d] transition duration-300 hover:-translate-y-1 hover:border-cyan-500/50 hover:shadow-lg hover:shadow-purple-950/30">
      <Link href={`/title/${item.slug}`} className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
        <img
          src={poster}
          alt={item.title}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-transparent to-transparent opacity-80" />
        <span className={`absolute right-2 top-2 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${TIER_STYLES[item.requiredTier] || TIER_STYLES.FREE}`}>
          {item.requiredTier}
        </span>
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 opacity-0 transition group-hover:opacity-100">
          <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 px-2.5 py-1 text-xs font-bold text-slate-950">
            <Play className="h-3.5 w-3.5 fill-current" /> Watch
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900/90 px-2 py-1 text-xs font-medium text-slate-200 border border-slate-700">
            <Info className="h-3.5 w-3.5" /> Details
          </span>
        </div>
      </Link>
      <div className="p-3">
        <Link href={`/title/${item.slug}`} className="line-clamp-1 text-sm font-semibold text-white hover:text-cyan-300">
          {item.title}
        </Link>
        <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
          <span>{item.releaseYear}</span>
          <span>•</span>
          <span>{item.type === 'SERIES' ? 'Series' : `${Math.round(item.durationSeconds / 60)}m`}</span>
          <span>•</span>
          <span>{item.maturityRating}</span>
        </div>
        {item.reasons && item.reasons.length > 0 && (
          <p className="mt-1.5 line-clamp-1 text-[11px] text-purple-300">{item.reasons[0]}</p>
        )}
      </div>
    </div>
  );
}
