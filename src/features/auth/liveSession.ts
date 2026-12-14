'use client';

// Live-mode session: who is signed in comes from the server (/api/me), which
// reads the Supabase Auth cookie. Shaped like the mock session so pages
// don't care which one is in use.

import { supabaseBrowser } from '@/lib/supabase/browser';
import type { User } from '@/types/auth-pod';

export type LiveSessionState =
  | { status: 'loading'; user: null }
  | { status: 'signed-out'; user: null }
  | { status: 'signed-in'; user: User };

const LOADING: LiveSessionState = { status: 'loading', user: null };
const SIGNED_OUT: LiveSessionState = { status: 'signed-out', user: null };

let state: LiveSessionState = LOADING;
let started = false;
const listeners = new Set<() => void>();
const set = (next: LiveSessionState) => {
  state = next;
  listeners.forEach((l) => l());
};

async function refresh(): Promise<void> {
  try {
    const res = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' });
    set(res.ok ? { status: 'signed-in', user: (await res.json()) as User } : SIGNED_OUT);
  } catch {
    set(SIGNED_OUT);
  }
}

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  void refresh();
  // Sign-in in another tab, sign-out, or a refreshed token: ask the server again.
  supabaseBrowser().auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') set(SIGNED_OUT);
    else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') void refresh();
  });
}

export function subscribeLive(onChange: () => void) {
  start();
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export const getLiveSnapshot = () => state;
export const getLiveServerSnapshot = () => LOADING;

/** Start GitHub sign-in. The browser leaves for GitHub and comes back to /auth/callback. */
export async function signInWithGitHub(next = '/dashboard'): Promise<void> {
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: 'github', options: { redirectTo } });
  if (error) throw error;
}

export async function signOutLive(): Promise<void> {
  set(SIGNED_OUT);
  await supabaseBrowser().auth.signOut();
}
