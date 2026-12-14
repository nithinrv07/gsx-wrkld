import { NextResponse, type NextRequest } from 'next/server';
import { supabaseAuth } from '@/server/auth';

// GitHub sends people back here (through Supabase) after they approve sign-in.
// Swap the one-time code for a session cookie, then continue into the app.
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get('code');
  // Only same-site paths, so this can't be used to redirect people elsewhere.
  const next = url.searchParams.get('next') ?? '';
  const target = /^\/(?![/\\])/.test(next) ? next : '/dashboard';

  if (code) {
    const { error } = await (await supabaseAuth()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(target, url.origin));
  }
  const reason = url.searchParams.get('error_description') ?? 'Sign-in did not finish. Please try again.';
  return NextResponse.redirect(new URL(`/sign-in?error=${encodeURIComponent(reason)}`, url.origin));
}
