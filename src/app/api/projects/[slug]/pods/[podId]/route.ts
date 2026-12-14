import type { NextRequest } from 'next/server';
import { HttpError } from '@/server/db';
import { handle, readJson } from '@/server/http';
import { getPod, savePodMembers } from '@/server/repo';
import type { PodMember } from '@/types/auth-pod';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/pods/[podId]'>) {
  return handle(async () => {
    const { slug, podId } = await ctx.params;
    const pod = await getPod(slug, podId);
    if (!pod) throw new HttpError(404, 'Pod not found.');
    return pod;
  });
}

/** Replace the pod's member list (add, remove, role change). */
export async function PUT(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/pods/[podId]'>) {
  return handle(async () => {
    const { slug, podId } = await ctx.params;
    const body = await readJson<{ members: PodMember[] }>(request);
    return savePodMembers(slug, podId, body.members as PodMember[]);
  });
}
