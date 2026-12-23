'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function ProcessingJobsPage() {
  const { toast } = useAuth();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['ops-jobs'],
    queryFn: () => apiFetch<{ jobs: any[] }>('/media/jobs'),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/media/jobs/${id}/retry`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ops-jobs'] });
      toast('Job requeued for processing', 'success');
    },
    onError: (err: any) => toast(err?.message || 'Retry failed', 'error'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Media Operations — Processing Jobs</h1>
        <div className="space-y-3">
          {(data?.jobs || []).map((job) => (
            <div key={job.id} className="rounded-xl border border-slate-800 bg-[#0a0f1d] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">
                    {job.mediaAsset?.content?.title || 'Media Asset'} — <span className="text-xs text-slate-400">{job.mediaAsset?.originalFilename}</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    Job ID: <code>{job.id.slice(0, 8)}</code> • Attempts: {job.attempts}/{job.maxAttempts} • Progress: {job.progressPct}%
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    job.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-300' :
                    job.status === 'FAILED' ? 'bg-rose-500/20 text-rose-300' : 'bg-cyan-500/20 text-cyan-300'
                  }`}>
                    {job.status}
                  </span>
                  {job.status === 'FAILED' && (
                    <button onClick={() => retryMutation.mutate(job.id)} className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 px-3 py-1 text-xs font-bold text-slate-950">
                      <RotateCw className="h-3.5 w-3.5" /> Retry
                    </button>
                  )}
                </div>
              </div>
              {job.errorMessage && <p className="text-xs text-rose-300">Error: {job.errorMessage}</p>}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
