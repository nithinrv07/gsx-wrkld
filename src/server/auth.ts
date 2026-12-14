import 'server-only';

// Real sign-in (Stage 2): Supabase Auth with GitHub. The session lives in
// cookies set by @supabase/ssr; this module reads it on the server and maps
// the GitHub login to a row in `people` (who they are and their global role).

import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { User as AuthUser } from '@supabase/supabase-js';
import { check, db, HttpError } from './db';
import type { User } from '@/types/auth-pod';

const ROLES = ['Super Admin', 'Project Lead', 'Pod Lead', 'Contributor'] as const;

interface PersonRow {
  id: string;
  name: string;
  email: string;
  github_handle: string;
  image: string;
  global_role: User['globalRole'];
  auth_user_id: string | null;
}

const toUser = (r: PersonRow): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  image: r.image,
  githubHandle: r.github_handle,
  globalRole: (ROLES as readonly string[]).includes(r.global_role) ? r.global_role : 'Contributor',
});

/** Supabase client bound to this request's auth cookies (anon key: it can only manage the session). */
export async function supabaseAuth() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new HttpError(503, 'Sign-in is not configured on this server.');
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called while rendering a page, where cookies are read-only. The
          // browser client refreshes the session itself, so this is safe.
        }
      },
    },
  });
}

const initialsOf = (name: string) =>
  name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();

/** GitHub handles that get Super Admin on first sign-in (server setting, comma-separated). */
const superAdminHandles = () =>
  new Set(
    (process.env.WRKLD_SUPER_ADMINS ?? '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );

/**
 * The `people` row for a GitHub login, created on first sign-in. New people
 * are Contributors, except handles listed in WRKLD_SUPER_ADMINS. Nobody is
 * matched to an existing person by handle or email: those can't be trusted
 * (the mock people's handles are made up), so a role is never inherited.
 */
async function personFor(auth: AuthUser): Promise<User> {
  const linked = (await db().from('people').select('*').eq('auth_user_id', auth.id).maybeSingle().then(check)) as PersonRow | null;
  if (linked) return toUser(linked);

  const meta = auth.user_metadata ?? {};
  const handle = String(meta.user_name ?? meta.preferred_username ?? '').trim();
  const name = String(meta.full_name ?? meta.name ?? '').trim() || handle || 'New member';
  const noreply = `${handle || auth.id}@users.noreply.github.com`.toLowerCase();
  const row = {
    id: `usr-${auth.id.replace(/-/g, '').slice(0, 12)}`,
    name,
    email: (auth.email ?? noreply).toLowerCase(),
    initials: initialsOf(name),
    github_handle: handle,
    image: String(meta.avatar_url ?? ''),
    global_role: handle && superAdminHandles().has(handle.toLowerCase()) ? 'Super Admin' : 'Contributor',
    auth_user_id: auth.id,
  };
  let created = await db().from('people').insert(row).select('*').single();
  if (created.error?.code === '23505') {
    // Email already used by another person row (e.g. a mock person): use the GitHub no-reply address.
    created = await db().from('people').insert({ ...row, email: noreply }).select('*').single();
  }
  if (created.error?.code === '23505') {
    // Two first requests raced: the other one created the row.
    const again = await db().from('people').select('*').eq('auth_user_id', auth.id).single();
    return toUser(check(again) as PersonRow);
  }
  return toUser(check(created) as PersonRow);
}

/** The signed-in person, or null. */
export async function currentUser(): Promise<User | null> {
  const { data } = await (await supabaseAuth()).auth.getUser();
  return data.user ? personFor(data.user) : null;
}

/** The signed-in person; 401 if nobody is signed in. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'Please sign in to continue.');
  return user;
}

/** Everyone in the workspace, for people pickers. */
export async function listPeople(): Promise<User[]> {
  const rows = (await db().from('people').select('*').order('name').then(check)) as PersonRow[];
  return rows.map(toUser);
}

/**
 * Change someone's global role (Super Admins only: the route checks that).
 * The workspace always keeps at least one Super Admin.
 */
export async function setGlobalRole(personId: string, role: unknown): Promise<User> {
  if (typeof role !== 'string' || !(ROLES as readonly string[]).includes(role)) {
    throw new HttpError(422, `Unknown role. Choose one of: ${ROLES.join(', ')}.`);
  }
  const { data, error } = await db().from('people').select('*').eq('id', personId).maybeSingle();
  check({ data, error });
  if (!data) throw new HttpError(404, 'Person not found.');
  const person = data as PersonRow;
  if (person.global_role === 'Super Admin' && role !== 'Super Admin') {
    const admins = (await db().from('people').select('id').eq('global_role', 'Super Admin').then(check)) as { id: string }[];
    if (admins.length <= 1) throw new HttpError(422, 'The workspace needs at least one Super Admin.');
  }
  return toUser(check(await db().from('people').update({ global_role: role }).eq('id', personId).select('*').single()) as PersonRow);
}
