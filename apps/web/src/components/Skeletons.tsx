export function CardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-800/80 bg-slate-900/70 p-2">
      <div className="aspect-[2/3] w-full rounded-lg bg-slate-800" />
      <div className="mt-3 h-4 w-3/4 rounded bg-slate-800" />
      <div className="mt-2 h-3 w-1/2 rounded bg-slate-800/70" />
    </div>
  );
}

export function CarouselSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}
