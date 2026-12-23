import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: 'StreamSphere — Video Content, Playback Entitlements & Subscription Platform',
  description: 'Next-generation OTT streaming platform with entitlement-gated playback and multi-role operations.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050811] text-slate-100 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
