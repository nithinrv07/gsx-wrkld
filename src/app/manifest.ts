import type { MetadataRoute } from 'next';

// Makes Wrkld installable: "Add to Home screen" on Android and iPhone, or
// the install button in desktop Chrome/Edge. It then opens in its own
// window with no browser bars, like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Wrkld — Pod-First Agile Management',
    short_name: 'Wrkld',
    description: 'Plan projects, pods, sprints and tickets with your team.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f8f9fd',
    theme_color: '#5851d8',
    categories: ['productivity', 'business'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Dashboard', url: '/dashboard', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Projects', url: '/projects', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
