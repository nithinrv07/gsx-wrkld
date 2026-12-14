import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { getTicket, moveTicket } from '@/server/repo';
import { assertCanMoveTicket } from '@/server/policy';
import type { TicketStatus } from '@/types/ticket';

export async function POST(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets/[key]/move'>) {
  return handle(async ({ user }) => {
    const { slug, key } = await ctx.params;
    const body = await readJson<{ status: string }>(request);
    if (typeof body.status === 'string') {
      await assertCanMoveTicket(user, slug, await getTicket(key), body.status as TicketStatus);
    }
    return moveTicket(slug, key, body.status);
  });
}
