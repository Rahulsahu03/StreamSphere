'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/components/providers';
import { Sparkles } from 'lucide-react';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type FormValues = z.infer<typeof schema>;

const DEMO_ACCOUNTS = [
  { label: 'Viewer (Premium)', email: 'viewer@streamsphere.local' },
  { label: 'Viewer (Expired)', email: 'expired.viewer@streamsphere.local' },
  { label: 'Content Editor', email: 'editor@streamsphere.local' },
  { label: 'Media Ops', email: 'mediaops@streamsphere.local' },
  { label: 'Sub Support', email: 'support@streamsphere.local' },
  { label: 'Admin', email: 'admin@streamsphere.local' },
];

export default function LoginPage() {
  const { login, toast } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      if (user.role === 'CONTENT_EDITOR') router.push('/studio');
      else if (user.role === 'MEDIA_OPS') router.push('/ops/jobs');
      else if (user.role === 'SUBSCRIPTION_SUPPORT') router.push('/support');
      else if (user.role === 'ADMIN') router.push('/admin');
      else router.push('/home');
    } catch (err: any) {
      const msg = err?.message || 'Sign in failed';
      setServerError(msg);
      toast(msg, 'error');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050811] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0a0f1d] p-8 shadow-2xl">
        <Link href="/" className="mb-6 flex items-center gap-2 text-xl font-extrabold text-white">
          <Sparkles className="h-6 w-6 text-cyan-400" /> StreamSphere
        </Link>
        <h1 className="text-2xl font-bold">Sign in to your account</h1>
        <p className="mt-1 text-sm text-slate-400">Access your streams, playlists, or role workspace.</p>

        {serverError && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-sm text-rose-200">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-slate-400">Email</label>
            <input
              id="email"
              type="email"
              {...register('email')}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="you@streamsphere.local"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-slate-400">Password</label>
            <input
              id="password"
              type="password"
              {...register('password')}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              placeholder="••••••••"
            />
            {errors.password && <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-cyan-400 py-2.5 text-sm font-bold text-slate-950 hover:opacity-95 disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-800 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Local Demo Accounts (Pass: StreamSphere123!)</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((d) => (
              <button
                key={d.email}
                type="button"
                onClick={() => {
                  setValue('email', d.email);
                  setValue('password', 'StreamSphere123!');
                }}
                className="rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-left text-xs text-slate-300 hover:border-cyan-400 hover:text-white"
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-400">
          New to StreamSphere?{' '}
          <Link href="/register" className="font-semibold text-cyan-400 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
