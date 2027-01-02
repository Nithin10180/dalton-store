import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Official Supabase SSR callback handler for Google, GitHub, Microsoft (Azure),
 * Magic Link, Email Confirmation, and Password Reset flows.
 * Appends `merge=pending` so AuthProvider runs the idempotent guest cart/wishlist
 * merge exactly once for the newly authenticated customer (never merging demo orders).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const providerError = searchParams.get("error") ?? searchParams.get("error_description");
  const nextPath = sanitizeRedirectPath(searchParams.get("next"), "/account");

  if (providerError) {
    const safeCode = providerError.toLowerCase().includes("denied")
      ? "access_denied"
      : "auth_callback_failed";
    return NextResponse.redirect(`${origin}/account/login?error=${encodeURIComponent(safeCode)}`);
  }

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

  const target = new URL(nextPath, origin);
  if (!target.pathname.startsWith("/account/reset-password")) {
    target.searchParams.set("merge", "pending");
  }
  return NextResponse.redirect(target.toString());
}
