'use client';

import { useMockSession } from '@/features/auth/useMockSession';
import type { User } from '@/types/auth-pod';
import { CurrentUser, Viewer } from '@/types/dashboard';

const titleCase = (s: string) =>
  s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(' ');

export function toCurrentUser(user: User): CurrentUser {
  const name = titleCase(user.name);
  return {
    id: user.id,
    name,
    initials: name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    email: user.email,
    githubHandle: user.githubHandle,
    role: user.globalRole,
  };
}

export type ViewerState =
  | { status: 'loading' | 'signed-out'; user: null; viewer: null }
  | { status: 'signed-in'; user: CurrentUser; viewer: Viewer };

/** The signed-in user, from the shared (mock) session. */
export function useViewer(): ViewerState {
  const session = useMockSession();
  if (session.status !== 'signed-in') return { status: session.status, user: null, viewer: null };
  const user = toCurrentUser(session.user);
  return { status: 'signed-in', user, viewer: { id: user.id, role: user.role } };
}
