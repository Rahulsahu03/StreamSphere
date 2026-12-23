'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Laptop, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers';

export default function DevicesPage() {
  const { toast } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');

  const { data } = useQuery({
    queryKey: ['devices'],
    queryFn: () => apiFetch<{ devices: any[] }>('/devices'),
  });

  const registerDevice = useMutation({
    mutationFn: () =>
      apiFetch('/devices', {
        method: 'POST',
        body: JSON.stringify({ name, type: 'WEB', fingerprint: `manual-${Date.now()}` }),
      }),
    onSuccess: () => {
      setName('');
      qc.invalidateQueries({ queryKey: ['devices'] });
      toast('Device registered', 'success');
    },
  });

  const revokeDevice = useMutation({
    mutationFn: (id: string) => apiFetch(`/devices/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices'] });
      toast('Device & active streams revoked', 'info');
    },
  });

  return (
    <AppShell>
      <div className="space-y-6 max-w-4xl">
        <h1 className="text-2xl font-bold">Device Management</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) registerDevice.mutate();
          }}
          className="flex gap-3 rounded-2xl border border-slate-800 bg-[#0a0f1d] p-4"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Register new device (e.g. Living Room TV)"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white"
            required
          />
          <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950">
            Register
          </button>
        </form>

        <div className="space-y-3">
          {(data?.devices || []).map((d) => (
            <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0a0f1d] p-4">
              <div className="flex items-center gap-3">
                <Laptop className="h-5 w-5 text-cyan-400" />
                <div>
                  <p className="font-semibold text-white">{d.name} <span className="text-xs text-slate-400">({d.type})</span></p>
                  <p className="text-xs text-slate-400">
                    {d.isRevoked ? 'Revoked' : `Active • Last seen ${new Date(d.lastActiveAt).toLocaleString()}`}
                  </p>
                </div>
              </div>
              {!d.isRevoked && (
                <button onClick={() => revokeDevice.mutate(d.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/40">
                  <Trash2 className="h-3.5 w-3.5" /> Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
