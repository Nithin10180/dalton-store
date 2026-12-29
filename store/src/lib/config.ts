import type { PaymentMode } from "./types";

export type AccountStorageMode = "local" | "supabase";

export interface RuntimeConfigStatus {
  mode: PaymentMode;
  storageMode: AccountStorageMode;
  modeValid: boolean;
  supabaseConfigured: boolean;
  supabasePublicConfigured: boolean;
  googleAuthEnabled: boolean;
  razorpayTestConfigured: boolean;
  liveKeyRejected: boolean;
  missingEnv: string[];
  errorMessage: string | null;
  appOrigin: string;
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
  const googleAuthEnabled =
    (env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED ?? "false").trim().toLowerCase() === "true";
  const rzpKeyId = env.RAZORPAY_KEY_ID?.trim() ?? "";
  const rzpSecret = env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  const rzpWebhook = env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "";

  const liveKeyRejected = /^rzp_live_/i.test(rzpKeyId);
  const supabasePublicConfigured = Boolean(supabaseUrl && supabasePublishable);
  const supabaseConfigured = Boolean(supabasePublicConfigured && supabaseSecret);
  const storageMode: AccountStorageMode = supabasePublicConfigured ? "supabase" : "local";

  if (rawMode !== "demo" && rawMode !== "razorpay_test") {
    return {
      mode: "demo",
      storageMode,
      modeValid: false,
      supabaseConfigured,
      supabasePublicConfigured,
      googleAuthEnabled,
      razorpayTestConfigured: false,
      liveKeyRejected,
      missingEnv: ["PAYMENT_MODE"],
      errorMessage: `Unsupported PAYMENT_MODE "${rawMode}". Use "demo" or "razorpay_test".`,
      appOrigin,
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
      mode: "demo",
      storageMode,
      modeValid: true,
      supabaseConfigured,
      supabasePublicConfigured,
      googleAuthEnabled,
      razorpayTestConfigured: false,
      liveKeyRejected,
      missingEnv: [],
      errorMessage: liveKeyRejected
        ? "Live Razorpay keys are strictly forbidden in DALTON and will be rejected."
        : null,
      appOrigin,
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
    mode: "razorpay_test",
    storageMode,
    modeValid: true,
    supabaseConfigured,
    supabasePublicConfigured,
    googleAuthEnabled,
    razorpayTestConfigured,
    liveKeyRejected,
    missingEnv,
    errorMessage:
      missingEnv.length > 0
        ? `PAYMENT_MODE=razorpay_test is missing or has invalid configuration: ${missingEnv.join(", ")}. Browsing stays available; connected checkout is disabled.`
        : null,
    appOrigin,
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
