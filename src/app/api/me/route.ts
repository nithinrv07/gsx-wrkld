import { handle } from '@/server/http';

/** The signed-in person (401 if nobody is signed in). */
export async function GET() {
  return handle(async ({ user }) => user);
}
