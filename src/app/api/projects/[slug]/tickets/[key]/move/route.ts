import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { moveTicket } from '@/server/repo';

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets/[key]/move'>) {
  return handle(async () => {
    const { slug, key } = await ctx.params;
    const body = await readJson<{ status: string }>(request);
    return moveTicket(slug, key, body.status);
  });
}
