'use client';

import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import Link from 'next/link';
import { AlertTriangle, ShieldAlert, Play, Pause, RotateCcw } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';

interface VideoPlayerProps {
  contentId: string;
  title: string;
  durationSeconds: number;
  episodeId?: string | null;
}

export function VideoPlayer({ contentId, title, durationSeconds, episodeId }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [quality, setQuality] = useState<'auto' | '1080p' | '720p' | '360p'>('auto');
  const [authorizedQuality, setAuthorizedQuality] = useState<string>('720p');
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [position, setPosition] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    let active = true;
    let currentSessionId: string | null = null;

    async function initPlayback() {
      setLoading(true);
      setError(null);
      try {
        // Ensure a device exists
        const devRes = await apiFetch<{ devices: Array<{ id: string; isRevoked: boolean }> }>('/devices');
        let deviceId = devRes.devices.find((d) => !d.isRevoked)?.id;
        if (!deviceId) {
          const created = await apiFetch<{ device: { id: string } }>('/devices', {
            method: 'POST',
            body: JSON.stringify({
              name: 'Web Player',
              type: 'WEB',
              fingerprint: localStorage.getItem('ss_device_fp') || `web-${Date.now()}`,
            }),
          });
          deviceId = created.device.id;
        }

        const auth = await apiFetch<{
          sessionId: string;
          streamUrl: string;
          quality: string;
          resumePositionSeconds: number;
        }>('/playback/authorize', {
          method: 'POST',
          body: JSON.stringify({ contentId, episodeId: episodeId || null, deviceId, preferredQuality: quality }),
        });

        if (!active) return;
        currentSessionId = auth.sessionId;
        setSessionId(auth.sessionId);
        setStreamUrl(auth.streamUrl);
        setAuthorizedQuality(auth.quality);
        setPosition(auth.resumePositionSeconds || 0);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiClientError) {
          setError({ code: err.code, message: err.message });
        } else {
          setError({ code: 'PLAYBACK_ERROR', message: 'Unable to authorize playback session' });
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initPlayback();

    return () => {
      active = false;
      if (currentSessionId) {
        apiFetch('/playback/end', { method: 'POST', body: JSON.stringify({ sessionId: currentSessionId }) }).catch(() => {});
      }
    };
  }, [contentId, episodeId, quality]);

  // Attach HLS.js to video element
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl) return;

    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hls.loadSource(streamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (position > 0) video.currentTime = position;
      });
      return () => hls.destroy();
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
    }
  }, [streamUrl]);

  // Heartbeat every 30s
  useEffect(() => {
    if (!sessionId) return;
    const timer = setInterval(() => {
      apiFetch('/playback/heartbeat', { method: 'POST', body: JSON.stringify({ sessionId }) }).catch((err) => {
        if (err instanceof ApiClientError) {
          setError({ code: err.code, message: err.message });
        }
      });
    }, 30000);
    return () => clearInterval(timer);
  }, [sessionId]);

  const syncProgress = async (newPos: number) => {
    if (!sessionId) return;
    setPosition(newPos);
    await apiFetch('/playback/progress', {
      method: 'POST',
      body: JSON.stringify({
        sessionId,
        positionSeconds: Math.floor(newPos),
        durationSeconds: Math.max(1, durationSeconds || 3600),
        clientTimestamp: Date.now(),
        idempotencyKey: `${sessionId}-${Math.floor(newPos)}-${Date.now()}`,
      }),
    }).catch(() => {});
  };

  if (loading) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-slate-800 bg-slate-950">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          <p className="text-sm text-slate-400">Authorizing encrypted playback session...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-rose-500/40 bg-[#0b0f1d] p-8 text-center">
        <ShieldAlert className="h-12 w-12 text-rose-400" />
        <h2 className="mt-4 text-xl font-bold text-white">{error.code.replace(/_/g, ' ')}</h2>
        <p className="mt-2 max-w-md text-sm text-slate-300">{error.message}</p>
        <div className="mt-6 flex gap-3">
          {error.code === 'SUBSCRIPTION_EXPIRED' || error.code === 'ENTITLEMENT_REQUIRED' ? (
            <Link href="/plans" className="rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950">
              Upgrade / Renew Plan
            </Link>
          ) : null}
          <Link href="/devices" className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-white">
            Manage Devices
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-2xl">
        <video
          ref={videoRef}
          controls
          playsInline
          onPlay={() => setIsPlaying(true)}
          onPause={(e) => {
            setIsPlaying(false);
            syncProgress(e.currentTarget.currentTime);
          }}
          className="h-full w-full"
        />
        {/* Synthetic HLS visual overlay for headless/mocked streams */}
        <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-lg bg-slate-950/80 px-3 py-1.5 text-xs border border-slate-800">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-semibold text-white">{title}</span>
          <span className="text-cyan-300">• {authorizedQuality}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0a0f1d] px-4 py-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-slate-400">Session: <code className="text-cyan-300">{sessionId?.slice(0, 8)}</code></span>
          <span className="text-slate-400">Resume Pos: <strong className="text-white">{position}s</strong></span>
          <button
            type="button"
            onClick={() => syncProgress(position + 30)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-slate-200 hover:border-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Sync +30s Progress
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400">Quality:</span>
          {(['auto', '1080p', '720p', '360p'] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuality(q)}
              className={`rounded-lg px-2.5 py-1 font-semibold ${
                quality === q ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
