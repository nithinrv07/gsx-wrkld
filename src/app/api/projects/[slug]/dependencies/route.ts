import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { addDependency, listDependencies, removeDependency } from '@/server/repo';
import type { TicketDependency } from '@/types/ticket';
import { assertCanFlagBlocker } from '@/server/policy';

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[slug]/dependencies'>) {
  return handle(async () => listDependencies((await ctx.params).slug));
}

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/dependencies'>) {
  return handle(async ({ user }) => {
    const { slug } = await ctx.params;
    await assertCanFlagBlocker(user, slug);
    return addDependency(slug, await readJson<TicketDependency>(request));
  }, 201);
}

export async function DELETE(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/dependencies'>) {
  return handle(async ({ user }) => {
    await assertCanFlagBlocker(user, (await ctx.params).slug);
    await removeDependency((await ctx.params).slug, await readJson<TicketDependency>(request));
    return null;
  }, 204);
}
