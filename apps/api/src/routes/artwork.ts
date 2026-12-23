import { Router } from 'express';

export const artworkRouter = Router();

const PALETTES = [
  ['#0f172a', '#6d28d9', '#22d3ee'],
  ['#090d16', '#9333ea', '#06b6d4'],
  ['#111827', '#4f46e5', '#38bdf8'],
  ['#0b1120', '#7e22ce', '#2dd4bf'],
  ['#0a0f1d', '#be185d', '#22d3ee'],
];

function hashSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) {
    h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return h;
}

function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] || c));
}

artworkRouter.get('/:slug', (req, res) => {
  const slug = req.params.slug || 'streamsphere';
  const type = req.query.type === 'backdrop' ? 'backdrop' : 'poster';
  const width = type === 'backdrop' ? 1280 : 600;
  const height = type === 'backdrop' ? 720 : 900;
  const palette = PALETTES[hashSlug(slug) % PALETTES.length];
  const title = slug
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette[0]}"/>
      <stop offset="55%" stop-color="${palette[1]}" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#050811"/>
    </linearGradient>
    <radialGradient id="glow" cx="75%" cy="25%" r="60%">
      <stop offset="0%" stop-color="${palette[2]}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${palette[0]}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <rect width="${width}" height="${height}" fill="url(#glow)"/>
  <circle cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.24)}" r="${type === 'backdrop' ? 190 : 120}" fill="${palette[2]}" fill-opacity="0.14"/>
  <rect x="40" y="${height - 150}" width="180" height="4" rx="2" fill="${palette[2]}"/>
  <text x="40" y="${height - 100}" fill="#f8fafc" font-family="system-ui, -apple-system, sans-serif" font-size="${type === 'backdrop' ? 52 : 38}" font-weight="800">${escapeXml(title)}</text>
  <text x="40" y="${height - 62}" fill="#94a3b8" font-family="system-ui, -apple-system, sans-serif" font-size="18" letter-spacing="3">STREAMSPHERE ORIGINAL</text>
</svg>`;

  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(svg);
});
