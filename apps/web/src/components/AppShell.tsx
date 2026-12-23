'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home, Compass, Film, Tv, Grid, Search, Clock, History, ListVideo,
  CreditCard, Laptop, User, Clapperboard, Upload, Cpu, Headphones,
  Shield, BarChart3, FileText, LogOut, Menu, X, Sparkles,
} from 'lucide-react';
import { useAuth } from './providers';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileOpen(false);
    }
  };

  const viewerLinks = [
    { href: '/home', label: 'Home', icon: Home },
    { href: '/browse', label: 'Browse All', icon: Compass },
    { href: '/movies', label: 'Movies', icon: Film },
    { href: '/series', label: 'Series', icon: Tv },
    { href: '/categories', label: 'Categories', icon: Grid },
    { href: '/continue-watching', label: 'Continue Watching', icon: Clock },
    { href: '/history', label: 'Watch History', icon: History },
    { href: '/playlists', label: 'My Playlists', icon: ListVideo },
    { href: '/plans', label: 'Plans', icon: CreditCard },
    { href: '/devices', label: 'Devices', icon: Laptop },
    { href: '/account', label: 'Account', icon: User },
  ];

  const roleLinks: Array<{ href: string; label: string; icon: any; roles: string[] }> = [
    { href: '/studio', label: 'Content Studio', icon: Clapperboard, roles: ['CONTENT_EDITOR', 'ADMIN'] },
    { href: '/studio/upload', label: 'Media Upload', icon: Upload, roles: ['CONTENT_EDITOR', 'ADMIN'] },
    { href: '/ops/jobs', label: 'Processing Jobs', icon: Cpu, roles: ['MEDIA_OPS', 'ADMIN'] },
    { href: '/support', label: 'Sub Support', icon: Headphones, roles: ['SUBSCRIPTION_SUPPORT', 'ADMIN'] },
    { href: '/admin', label: 'Admin Console', icon: Shield, roles: ['ADMIN'] },
    { href: '/admin/analytics', label: 'Analytics', icon: BarChart3, roles: ['ADMIN', 'SUBSCRIPTION_SUPPORT'] },
    { href: '/admin/audit-logs', label: 'Audit Logs', icon: FileText, roles: ['ADMIN'] },
  ];

  const visibleRoleLinks = user ? roleLinks.filter((l) => l.roles.includes(user.role)) : [];

  return (
    <div className="min-h-screen bg-[#050811] text-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-800/80 bg-[#070b16]/95 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <Link href={user ? '/home' : '/'} className="flex items-center gap-2.5 font-extrabold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-600 to-cyan-400 text-slate-950">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="bg-gradient-to-r from-white via-cyan-200 to-purple-300 bg-clip-text text-lg text-transparent">
              StreamSphere
            </span>
          </Link>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden text-slate-400 hover:text-white" aria-label="Close navigation">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Streaming</p>
            <div className="mt-2 space-y-1">
              {viewerLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-gradient-to-r from-purple-600/30 to-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {visibleRoleLinks.length > 0 && (
            <div>
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-purple-400">Operations & Role</p>
              <div className="mt-2 space-y-1">
                {visibleRoleLinks.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        active
                          ? 'bg-purple-600/30 text-purple-200 border border-purple-500/40'
                          : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#050811]/90 px-4 sm:px-6 backdrop-blur-xl">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden rounded-lg border border-slate-800 p-2 text-slate-300" aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={handleSearch} className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies, series, sci-fi..."
                className="w-full rounded-xl border border-slate-800 bg-slate-900/80 py-2 pl-9 pr-4 text-sm text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-xs font-semibold text-white">{user.displayName}</span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-cyan-400">{user.role.replace('_', ' ')}</span>
                </div>
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-500/50 hover:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400">
                  Sign in
                </Link>
                <Link href="/register" className="rounded-lg bg-gradient-to-r from-purple-600 to-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950">
                  Join Now
                </Link>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
