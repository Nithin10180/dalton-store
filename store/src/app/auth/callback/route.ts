import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Official Supabase SSR OAuth / Email confirmation callback handler.
 * Validates safe relative redirect paths to prevent open-redirect attacks.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), "/account");

  if (!code) {
    return NextResponse.redirect(`${origin}/account/login?error=missing_code`);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/account/login?error=auth_unconfigured`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/account/login?error=auth_callback_failed`);
  }

  return NextResponse.redirect(`${origin}${nextPath}`);
}
