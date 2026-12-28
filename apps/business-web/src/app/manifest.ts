import type { MetadataRoute } from 'next';

/** Lets the site be added to a home screen. The icons come from scripts/render-icons.mjs. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Waves Business',
    short_name: 'Waves Business',
    description: 'Team, attendance, wages, vendors, clients and bills in one place.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F3F1FB',
    theme_color: '#0A66C2',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
