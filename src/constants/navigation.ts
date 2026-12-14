import { NavItem, UserProfile } from '@/types';

// The app has two destinations (spec 12.2). Pods, sprints, boards and progress
// are reached from inside a project.
export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', iconName: 'Home' },
  { label: 'Projects', href: '/projects', iconName: 'Projects' },
];

/**
 * Shown while nobody is signed in (or the session is still loading). It has
 * the lowest role, so nothing is offered that a signed-out visitor can't do.
 */
export const SIGNED_OUT_USER: UserProfile = {
  name: '',
  role: 'Contributor',
  initials: '',
  email: '',
};
