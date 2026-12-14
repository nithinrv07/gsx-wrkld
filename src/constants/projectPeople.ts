// Everyone who can lead or join a project: the people you can sign in as
// (MOCK_USERS, with their real roles and emails). Roles use the Blueprint names.
// When GitHub sign-in lands this becomes the list of people in the workspace.

import { useMemo } from 'react';
import { MOCK_USERS } from '@/lib/mocks/pod-auth.mock';
import { usePeople } from '@/features/auth/people';
import type { User } from '@/types/auth-pod';

export interface ProjectPersonOption {
  name: string;
  email: string;
  initials: string;
  role: string;
}

const initialsOf = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const toProjectPerson = (u: User): ProjectPersonOption => ({
  name: u.name,
  email: u.email,
  initials: initialsOf(u.name),
  role: u.globalRole,
});

/** Mock mode's list (the 5 sign-in people). Components use useProjectPeople(). */
export const PROJECT_PEOPLE: ProjectPersonOption[] = MOCK_USERS.map(toProjectPerson);

/** Everyone who can lead or join a project: mock people, or everyone signed up in live mode. */
export function useProjectPeople(): ProjectPersonOption[] {
  const people = usePeople();
  return useMemo(() => people.map(toProjectPerson), [people]);
}

/** Find a person by email (case-insensitive). */
export const findProjectPerson = (email: string, list: ProjectPersonOption[] = PROJECT_PEOPLE) =>
  list.find((p) => p.email.toLowerCase() === email.toLowerCase());
