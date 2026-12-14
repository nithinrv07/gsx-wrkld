'use client';

// Browser Supabase client, used only for sign-in and sign-out. It keeps the
// session in cookies (via @supabase/ssr) so the server can read it, and
// refreshes it in the background. It never reads data: the tables refuse the
// public key (RLS); data goes through the app's /api routes.

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function supabaseBrowser(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error('Sign-in is not configured.');
    client = createBrowserClient(url, key);
  }
  return client;
}
