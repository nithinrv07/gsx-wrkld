'use client';

import { useEffect } from 'react';

/** Registers /sw.js (offline screen) in production builds only. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Not fatal: the app works the same without it.
    });
  }, []);
  return null;
}
