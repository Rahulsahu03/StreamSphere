import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['@prisma/client', 'argon2', 'bullmq', 'ioredis'],
  async rewrites() {
    const apiBase = process.env.API_INTERNAL_URL;
    if (!apiBase) return [];
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiBase}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
