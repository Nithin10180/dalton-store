import "server-only";
import { createSupabaseServerClient } from "./supabase/server";

export interface VerifiedSession {
  userId: string;
  email: string | null;
  role: "customer" | "admin";
  provider: string | null;
}

/**
 * Validates the current Supabase session AND reads the authoritative role from
 * public.user_roles (never from editable profile metadata or email strings).
 * Returns null if unconfigured, unauthenticated, or unverifiable.
 */
export async function getVerifiedSession(): Promise<VerifiedSession | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: userData, error } = await supabase.auth.getUser();
  if (error || !userData.user) return null;

  const { data: roleRow, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (roleError) return null;

  const role = roleRow?.role === "admin" ? "admin" : "customer";
  const provider =
    typeof userData.user.app_metadata?.provider === "string"
      ? userData.user.app_metadata.provider
      : null;

  return {
    userId: userData.user.id,
    email: userData.user.email ?? null,
    role,
    provider,
  };
}

/**
 * Strictly validates that the caller is a verified admin in public.user_roles.
 * Denies access whenever the session or role cannot be verified.
 */
export async function requireVerifiedAdmin(): Promise<VerifiedSession | null> {
  const session = await getVerifiedSession();
  if (!session || session.role !== "admin") return null;
  return session;
}

/**
 * Only allows same-origin relative paths for post-login redirects.
 * Prevents open-redirect attacks on OAuth / auth callbacks.
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = "/account"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  if (/^\/https?:/i.test(trimmed)) return fallback;
  return trimmed;
}
