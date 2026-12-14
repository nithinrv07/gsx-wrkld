import type { NextRequest } from 'next/server';
import { handle, readJson } from '@/server/http';
import { updateTicket } from '@/server/repo';
import type { UpdateTicketInput } from '@/types/ticket';

export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/projects/[slug]/tickets/[key]'>) {
  return handle(async () => {
    const { slug, key } = await ctx.params;
    return updateTicket(slug, key, await readJson<UpdateTicketInput>(request));
  });
}
