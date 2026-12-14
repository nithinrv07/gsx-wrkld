import type { NextRequest } from 'next/server';
import { HttpError } from '@/server/db';
import { handle, readJson } from '@/server/http';
import { getPod, savePodMembers } from '@/server/repo';
import type { PodMember } from '@/types/auth-pod';
import { assertCanSavePodMembers } from '@/server/policy';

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
  return handle(async ({ user }) => {
    const { slug, podId } = await ctx.params;
    const body = await readJson<{ members: PodMember[] }>(request);
    const pod = await getPod(slug, podId);
    if (!pod) throw new HttpError(404, 'Pod not found.');
    if (!Array.isArray(body.members)) throw new HttpError(422, 'Members must be a list.');
    await assertCanSavePodMembers(user, slug, pod.id, pod.members, body.members);
    return savePodMembers(slug, podId, body.members as PodMember[]);
  });
}
