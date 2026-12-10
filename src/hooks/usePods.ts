'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { podsApi, type CreatePodInput } from '@/services/api/podsApi';
import type { PodMember } from '@/types/auth-pod';

export const podKeys = {
  all: ['pods'] as const,
  byProject: (projectSlug: string) => [...podKeys.all, 'project', projectSlug.toLowerCase()] as const,
  detail: (projectSlug: string, podId: string) =>
    [...podKeys.byProject(projectSlug), 'detail', podId.toLowerCase()] as const,
};

export function useAllPods() {
  return useQuery({ queryKey: podKeys.all, queryFn: () => podsApi.listAllPods() });
}

export function usePods(projectSlug: string) {
  return useQuery({
    queryKey: podKeys.byProject(projectSlug),
    queryFn: () => podsApi.listPods(projectSlug),
    enabled: projectSlug.trim().length > 0,
  });
}

export function usePod(projectSlug: string, podId: string) {
  return useQuery({
    queryKey: podKeys.detail(projectSlug, podId),
    queryFn: () => podsApi.getPod(projectSlug, podId),
    enabled: projectSlug.trim().length > 0 && podId.trim().length > 0,
  });
}

/** Save a pod's member list (B7: member edits used to reset on reload). */
export function useSavePodMembers(projectSlug: string, podId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (members: PodMember[]) => podsApi.saveMembers(projectSlug, podId, members),
    onSuccess: () => {
      // Pod lists, project progress (pod leads) and the dashboard read pods.
      queryClient.invalidateQueries({ queryKey: podKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useCreatePod(projectSlug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePodInput) => podsApi.createPod(projectSlug, input),
    onSuccess: () => {
      // Pod lists, the /pods directory and dashboard roll-ups all read pods.
      queryClient.invalidateQueries({ queryKey: podKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
