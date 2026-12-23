'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function AuditLogsPage() {
  const { data } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => apiFetch<{ logs: any[] }>('/admin/audit-logs'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Security & Operations Audit Logs</h1>
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0a0f1d]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-900/60 uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Request ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(data?.logs || []).map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 text-slate-400">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 text-slate-200">{l.actor?.email || 'system'}</td>
                  <td className="px-4 py-3 font-semibold text-cyan-300">{l.action}</td>
                  <td className="px-4 py-3 text-slate-300">{l.resource}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{l.requestId?.slice(0, 8) || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
