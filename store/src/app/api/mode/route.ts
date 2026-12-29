import { NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/config";

export async function GET() {
  const status = getRuntimeConfig();
  return NextResponse.json({
    mode: status.mode,
    storageMode: status.storageMode,
    modeValid: status.modeValid,
    supabasePublicConfigured: status.supabasePublicConfigured,
    supabaseConfigured: status.supabaseConfigured,
    googleAuthEnabled: status.googleAuthEnabled,
    razorpayTestConfigured: status.razorpayTestConfigured,
    liveKeyRejected: status.liveKeyRejected,
    missingEnv: status.missingEnv,
    errorMessage: status.errorMessage,
  });
}
