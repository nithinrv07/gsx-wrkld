import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { createPod, listPods } from '@/server/repo';
import type { PodMember } from '@/types/auth-pod';
import { assertCanCreatePod } from '@/server/policy';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/pods'>) {
  return handle(async () => listPods((await ctx.params).slug));
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/pods'>) {
  return handle(async ({ user }) => {
    assertCanCreatePod(user);
    return createPod((await ctx.params).slug, await readJson<{ name: string; type: string; lead: PodMember | null }>(request));
  }, 201);
}
