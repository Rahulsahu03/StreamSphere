'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function MediaUploadPage() {
  const { toast } = useAuth();
  const qc = useQueryClient();
  const [contentId, setContentId] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const { data: catalog } = useQuery({
    queryKey: ['upload-catalog'],
    queryFn: () => apiFetch<{ items: Array<{ id: string; title: string }> }>('/catalog?includeUnpublished=true&limit=50'),
  });
  const { data: assets } = useQuery({
    queryKey: ['media-assets'],
    queryFn: () => apiFetch<{ assets: any[] }>('/media/assets'),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const targetId = contentId || catalog?.items?.[0]?.id;
      if (!targetId) throw new Error('Select a content title first');

      if (file) {
        const fd = new FormData();
        fd.append('contentId', targetId);
        fd.append('file', file);
        return apiFetch('/media/upload', { method: 'POST', body: fd });
      }
      return apiFetch('/media/upload', {
        method: 'POST',
        body: JSON.stringify({
          contentId: targetId,
          filename: 'synthetic-master.mp4',
          mimeType: 'video/mp4',
          syntheticContent: 'SYNTHETIC_STREAMSPHERE_VIDEO_PAYLOAD',
        }),
      });
    },
    onSuccess: () => {
      setFile(null);
      qc.invalidateQueries({ queryKey: ['media-assets'] });
      toast('Media uploaded & transcoding queued!', 'success');
    },
    onError: (err: any) => toast(err?.message || 'Upload failed', 'error'),
  });

  return (
    <AppShell>
      <div className="space-y-8">
        <h1 className="text-2xl font-bold">Media Upload Dashboard</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            uploadMutation.mutate();
          }}
          className="space-y-4 rounded-2xl border border-slate-800 bg-[#0a0f1d] p-6 max-w-2xl"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400">Target Content Title</label>
            <select value={contentId} onChange={(e) => setContentId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">
              {(catalog?.items || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400">Master Video File (.mp4, .mov, .mkv, .webm) — Optional for Synthetic Demo</label>
            <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-1 block w-full text-sm text-slate-300" />
          </div>
          <button type="submit" disabled={uploadMutation.isPending} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950">
            <Upload className="h-4 w-4" /> {uploadMutation.isPending ? 'Uploading...' : 'Upload & Start Transcoding'}
          </button>
        </form>

        <div className="space-y-3">
          <h2 className="text-lg font-bold">Recent Media Assets</h2>
          {(assets?.assets || []).map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0a0f1d] p-4 text-sm">
              <div>
                <p className="font-semibold text-white">{a.originalFilename} <span className="text-xs text-slate-400">({a.content?.title})</span></p>
                <p className="text-xs text-slate-400">Status: <strong className="text-cyan-300">{a.status}</strong> • Renditions: {a.renditions?.map((r: any) => r.quality).join(', ') || 'Pending'}</p>
              </div>
              <span className="text-xs text-slate-500">{Math.round((a.fileSizeBytes || 0) / 1024)} KB</span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
