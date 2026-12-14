'use client';

import React, { createContext, useContext, useState, useMemo, useRef, useEffect } from 'react';
import { SIGNED_OUT_USER } from '@/constants/navigation';
import { UserProfile } from '@/types';
import { useMockSession } from '@/features/auth/useMockSession';

export type UserRole =
  | 'Super Admin'
  | 'Frontend Lead'
  | 'Project Lead'
  | 'Pod Lead'
  | 'Engineer'
  | 'Contributor'
  | 'Viewer';

export interface AuthContextType {
  user: UserProfile;
  setRole: (role: UserRole) => void;
  canCreateProject: boolean;
  canEditProject: (projectLeadEmail?: string) => boolean;
  canCreateSprint: boolean;
}

function titleCase(s: string): string {
  if (!s) return '';
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join(' ');
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

import { checkCanCreateProject, checkCanCreateSprint, checkCanEditProject } from './rbac-rules';
export { isSuperAdmin, checkCanCreateProject, checkCanEditProject, checkCanCreateSprint } from './rbac-rules';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const session = useMockSession();
  const [roleOverride, setRoleOverride] = useState<UserRole | null>(null);
  const prevUserIdRef = useRef<string | null>(null);

  // If session persona changes, reset any testing role override
  useEffect(() => {
    const currentId = session.status === 'signed-in' ? session.user.id : null;
    if (prevUserIdRef.current !== currentId) {
      prevUserIdRef.current = currentId;
      setRoleOverride(null);
    }
  }, [session]);

  const baseUser: UserProfile = useMemo(() => {
    if (session.status === 'signed-in' && session.user) {
      const name = titleCase(session.user.name);
      return {
        name,
        role: session.user.globalRole,
        email: session.user.email,
        avatarUrl: session.user.image,
        initials: initialsOf(name),
      };
    }
    return SIGNED_OUT_USER;
  }, [session]);

  const activeUser: UserProfile = useMemo(() => {
    if (roleOverride) {
      return { ...baseUser, role: roleOverride };
    }
    return baseUser;
  }, [baseUser, roleOverride]);

  const setRole = (role: UserRole) => {
    setRoleOverride(role);
  };

  const value = useMemo<AuthContextType>(() => {
    return {
      user: activeUser,
      setRole,
      canCreateProject: checkCanCreateProject(activeUser),
      canEditProject: (projectLeadEmail?: string) => checkCanEditProject(activeUser, projectLeadEmail),
      canCreateSprint: checkCanCreateSprint(activeUser),
    };
  }, [activeUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    // Fallback if rendered outside provider (e.g. in standalone tests)
    return {
      user: SIGNED_OUT_USER,
      setRole: () => {},
      canCreateProject: checkCanCreateProject(SIGNED_OUT_USER),
      canEditProject: (projectLeadEmail?: string) => checkCanEditProject(SIGNED_OUT_USER, projectLeadEmail),
      canCreateSprint: checkCanCreateSprint(SIGNED_OUT_USER),
    };
  }
  return context;
}
