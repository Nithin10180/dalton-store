import type { PaymentMode } from "./types";

export type AccountStorageMode = "local" | "supabase";

export interface AuthProviderFlags {
  google: boolean;
  github: boolean;
  microsoft: boolean;
  emailMagicLink: boolean;
  emailOtp: boolean;
  totpMfa: boolean;
}

export interface RuntimeConfigStatus {
  mode: PaymentMode;
  storageMode: AccountStorageMode;
  modeValid: boolean;
  supabaseConfigured: boolean;
  supabasePublicConfigured: boolean;
  googleAuthEnabled: boolean;
  githubAuthEnabled: boolean;
  microsoftAuthEnabled: boolean;
  emailMagicLinkEnabled: boolean;
  emailOtpEnabled: boolean;
  totpMfaEnabled: boolean;
  authProviders: AuthProviderFlags;
  razorpayTestConfigured: boolean;
  liveKeyRejected: boolean;
  missingEnv: string[];
  errorMessage: string | null;
  appOrigin: string;
}

function isFlagTrue(value: string | undefined): boolean {
  return (value ?? "false").trim().toLowerCase() === "true";
}

export function getPublicAuthFlags(
  env: Record<string, string | undefined> = process.env
): AuthProviderFlags {
  return {
    google: isFlagTrue(env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED),
    github: isFlagTrue(env.NEXT_PUBLIC_GITHUB_AUTH_ENABLED),
    microsoft: isFlagTrue(env.NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED),
    emailMagicLink: isFlagTrue(env.NEXT_PUBLIC_EMAIL_MAGIC_LINK_ENABLED),
    emailOtp: isFlagTrue(env.NEXT_PUBLIC_EMAIL_OTP_ENABLED),
    totpMfa: isFlagTrue(env.NEXT_PUBLIC_TOTP_MFA_ENABLED),
  };
}

export function getRuntimeConfig(
  env: Record<string, string | undefined> = process.env
): RuntimeConfigStatus {
  const rawMode = (env.PAYMENT_MODE ?? "demo").trim();
  const appOrigin = (env.APP_ORIGIN ?? "http://localhost:3000").trim();
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const supabasePublishable =
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
  const supabaseSecret = env.SUPABASE_SECRET_KEY?.trim() ?? "";
  const authProviders = getPublicAuthFlags(env);
  const rzpKeyId = env.RAZORPAY_KEY_ID?.trim() ?? "";
  const rzpSecret = env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  const rzpWebhook = env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "";

  const liveKeyRejected = /^rzp_live_/i.test(rzpKeyId);
  const supabasePublicConfigured = Boolean(supabaseUrl && supabasePublishable);
  const supabaseConfigured = Boolean(supabasePublicConfigured && supabaseSecret);
  const storageMode: AccountStorageMode = supabasePublicConfigured ? "supabase" : "local";

  const shared = {
    storageMode,
    supabaseConfigured,
    supabasePublicConfigured,
    googleAuthEnabled: authProviders.google,
    githubAuthEnabled: authProviders.github,
    microsoftAuthEnabled: authProviders.microsoft,
    emailMagicLinkEnabled: authProviders.emailMagicLink,
    emailOtpEnabled: authProviders.emailOtp,
    totpMfaEnabled: authProviders.totpMfa,
    authProviders,
    liveKeyRejected,
    appOrigin,
  };

  if (rawMode !== "demo" && rawMode !== "razorpay_test") {
    return {
      ...shared,
      mode: "demo",
      modeValid: false,
      razorpayTestConfigured: false,
      missingEnv: ["PAYMENT_MODE"],
      errorMessage: `Unsupported PAYMENT_MODE "${rawMode}". Use "demo" or "razorpay_test".`,
    };
  }

  const razorpayTestConfigured = Boolean(
    !liveKeyRejected &&
      /^rzp_test_[a-zA-Z0-9]+$/.test(rzpKeyId) &&
      rzpSecret &&
      rzpWebhook
  );

  if (rawMode === "demo") {
    return {
      ...shared,
      mode: "demo",
      modeValid: true,
      razorpayTestConfigured: false,
      missingEnv: [],
      errorMessage: liveKeyRejected
        ? "Live Razorpay keys are strictly forbidden in DALTON and will be rejected."
        : null,
    };
  }

  const missingEnv: string[] = [];
  if (!supabaseUrl) missingEnv.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!supabasePublishable) missingEnv.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseSecret) missingEnv.push("SUPABASE_SECRET_KEY");
  if (liveKeyRejected || !/^rzp_test_[a-zA-Z0-9]+$/.test(rzpKeyId)) {
    missingEnv.push("RAZORPAY_KEY_ID (must start with rzp_test_)");
  }
  if (!rzpSecret) missingEnv.push("RAZORPAY_KEY_SECRET");
  if (!rzpWebhook) missingEnv.push("RAZORPAY_WEBHOOK_SECRET");

  return {
    ...shared,
    mode: "razorpay_test",
    modeValid: true,
    razorpayTestConfigured,
    missingEnv,
    errorMessage:
      missingEnv.length > 0
        ? `PAYMENT_MODE=razorpay_test is missing or has invalid configuration: ${missingEnv.join(", ")}. Browsing stays available; connected checkout is disabled.`
        : null,
  };
}

export function isSameOriginWrite(
  request: Request,
  env: Record<string, string | undefined> = process.env
): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const allowed = new Set<string>();
  const appOrigin = (env.APP_ORIGIN ?? "").trim();
  if (appOrigin) {
    try {
      allowed.add(new URL(appOrigin).origin);
    } catch {
      // ignore invalid APP_ORIGIN
    }
  }
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    return false;
  }
  try {
    const reqHost = request.headers.get("host");
    if (reqHost) {
      allowed.add(`http://${reqHost}`);
      allowed.add(`https://${reqHost}`);
    }
    return allowed.has(new URL(origin).origin);
  } catch {
    return false;
  }
}
