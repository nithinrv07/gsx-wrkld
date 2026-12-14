import { connection } from 'next/server';
import { apiEnabled } from '@/server/http';
import { handlePullRequestEvent, verifySignature } from '@/server/github';

// GitHub → Wrkld. Add this URL as a webhook on a repository
// (Settings → Webhooks: content type application/json, the same secret as
// GITHUB_WEBHOOK_SECRET, event "Pull requests"). Not a signed-in user, so it
// doesn't use handle(): GitHub proves who it is by signing the body instead.

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  await connection();
  if (!apiEnabled()) return json({ message: 'Not found.' }, 404);

  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return json({ message: 'GitHub webhooks are not set up on this server.' }, 503);

  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get('x-hub-signature-256'), secret)) {
    return json({ message: 'Invalid signature.' }, 401);
  }

  const event = request.headers.get('x-github-event');
  if (event === 'ping') return json({ ok: true, message: 'Wrkld is connected.' });
  if (event !== 'pull_request') return json({ ok: true, ignored: event });

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ message: 'The body must be JSON.' }, 400);
  }
  try {
    return json({ ok: true, ...(await handlePullRequestEvent(payload as Parameters<typeof handlePullRequestEvent>[0])) });
  } catch (err) {
    console.error(err);
    return json({ message: 'Something went wrong on the server.' }, 500);
  }
}
