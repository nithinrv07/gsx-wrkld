import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { getTicket, updateTicket } from '@/server/repo';
import type { UpdateTicketInput } from '@/types/ticket';
import { assertCanUpdateTicket } from '@/server/policy';

export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets/[key]'>) {
  return handle(async ({ user }) => {
    const { slug, key } = await ctx.params;
    const input = await readJson<UpdateTicketInput>(request);
    await assertCanUpdateTicket(user, slug, await getTicket(key), input);
    return updateTicket(slug, key, input);
  });
}
