'use client';

// Everyone in the workspace, for people pickers (project lead, team, pod lead,
// pod members).
// - Mock mode: the 5 people you can sign in as.
// - Live mode: everyone who has signed in with GitHub, from /api/people.

import { useSyncExternalStore } from 'react';
import { MOCK_USERS } from '@/lib/mocks/pod-auth.mock';
import { isLive } from '@/services/api/http';
import type { User } from '@/types/auth-pod';

let people: User[] = isLive() ? [] : MOCK_USERS;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Live mode: (re)load the list from the server. Safe to call often. */
export function loadPeople(): Promise<void> {
  if (!isLive() || typeof window === 'undefined') return Promise.resolve();
  loading ??= fetch('/api/people', { cache: 'no-store', credentials: 'same-origin' })
    .then(async (res) => {
      if (res.ok) {
        people = (await res.json()) as User[];
        listeners.forEach((l) => l());
      }
    })
    .catch(() => {})
    .finally(() => {
      loading = null;
    });
  return loading;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (isLive() && people.length === 0) void loadPeople();
  return () => {
    listeners.delete(onChange);
  };
}

const snapshot = () => people;

/** The current list, without subscribing (for data-layer code). */
export const getPeople = (): User[] => people;

/** Everyone in the workspace; re-renders when the live list loads. */
export function usePeople(): User[] {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
