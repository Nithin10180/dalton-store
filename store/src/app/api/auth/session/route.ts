import { NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Returns the real server-verified Supabase session identity and role.
 * Never infers admin privileges from client state or email strings.
 */
export async function GET() {
  const cfg = getRuntimeConfig();
  if (!cfg.supabasePublicConfigured) {
    return NextResponse.json({
      configured: false,
      authenticated: false,
      user: null,
      role: "guest",
      isAdmin: false,
      aal: null,
      providers: [],
    });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({
      configured: false,
      authenticated: false,
      user: null,
      role: "guest",
      isAdmin: false,
      aal: null,
      providers: [],
    });
  }

  const { data: userData, error } = await supabase.auth.getUser();
  if (error || !userData.user) {
    return NextResponse.json({
      configured: true,
      authenticated: false,
      user: null,
      role: "guest",
      isAdmin: false,
      aal: null,
      providers: [],
    });
  }

  const user = userData.user;
  const [{ data: roleRow }, { data: profileRow }, { data: aalData }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("profiles")
      .select("display_name, phone, phone_verified, discreet_display, large_text, reduced_motion, size_unit")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => ({ data: null })),
  ]);

  const role = roleRow?.role === "admin" ? "admin" : "customer";
  const identities = user.identities ?? [];
  const providers = [...new Set(identities.map((id) => id.provider))];

  const rawName =
    profileRow?.display_name ??
    (user.user_metadata?.display_name as string | undefined) ??
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Customer";

  const avatarUrl =
    (user.user_metadata?.avatar_url as string | undefined) ??
    (user.user_metadata?.picture as string | undefined) ??
    null;

  return NextResponse.json({
    configured: true,
    authenticated: true,
    user: {
      id: user.id,
      email: user.email ?? null,
      emailVerified: Boolean(user.email_confirmed_at),
      displayName: String(rawName).slice(0, 80),
      avatarUrl:
        avatarUrl &&
        /^https:\/\/(lh3\.googleusercontent\.com|avatars\.githubusercontent\.com|graph\.microsoft\.com)\//.test(
          avatarUrl
        )
          ? avatarUrl
          : null,
      phone: profileRow?.phone ?? null,
      phoneVerified: Boolean(profileRow?.phone_verified),
      createdAt: user.created_at,
    },
    role,
    isAdmin: role === "admin",
    aal: aalData?.currentLevel ?? null,
    nextAal: aalData?.nextLevel ?? null,
    providers,
  });
}
