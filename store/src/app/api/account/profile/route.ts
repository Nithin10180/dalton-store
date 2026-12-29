import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOriginWrite } from "@/lib/config";
import { maskIndianMobile, normalizeIndianMobile } from "@/lib/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const profilePatchSchema = z
  .object({
    displayName: z.string().max(80).optional(),
    phone: z.string().max(24).optional().nullable(),
    discreetDisplay: z.boolean().optional(),
    largeText: z.boolean().optional(),
    reducedMotion: z.boolean().optional(),
    sizeUnit: z.enum(["cm", "in"]).optional(),
  })
  .strict();

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }
  const { data: userData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userData.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, phone, phone_verified, discreet_display, large_text, reduced_motion, size_unit")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  return NextResponse.json({
    userId: userData.user.id,
    displayName: profile?.display_name ?? null,
    phoneMasked: maskIndianMobile(profile?.phone),
    phoneVerified: false, // Unverified delivery contact only
    discreetDisplay: profile?.discreet_display ?? false,
    largeText: profile?.large_text ?? false,
    reducedMotion: profile?.reduced_motion ?? false,
    sizeUnit: profile?.size_unit ?? "cm",
  });
}

export async function PATCH(request: Request) {
  if (!isSameOriginWrite(request)) {
    return NextResponse.json({ error: "Cross-origin write blocked." }, { status: 403 });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }
  const { data: userData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userData.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile fields." }, { status: 400 });
  }

  let normalizedPhone: string | null | undefined = undefined;
  if (parsed.data.phone !== undefined) {
    if (parsed.data.phone === null || parsed.data.phone.trim() === "") {
      normalizedPhone = null;
    } else {
      const norm = normalizeIndianMobile(parsed.data.phone);
      if (!norm) {
        return NextResponse.json(
          { error: "Enter a valid 10-digit Indian mobile number or +91 form." },
          { status: 400 }
        );
      }
      normalizedPhone = norm;
    }
  }

  const updatePayload: Record<string, unknown> = {
    user_id: userData.user.id,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.displayName !== undefined) {
    updatePayload.display_name = parsed.data.displayName.trim();
  }
  if (normalizedPhone !== undefined) {
    updatePayload.phone = normalizedPhone;
    updatePayload.phone_verified = false;
  }
  if (parsed.data.discreetDisplay !== undefined) {
    updatePayload.discreet_display = parsed.data.discreetDisplay;
  }
  if (parsed.data.largeText !== undefined) {
    updatePayload.large_text = parsed.data.largeText;
  }
  if (parsed.data.reducedMotion !== undefined) {
    updatePayload.reduced_motion = parsed.data.reducedMotion;
  }
  if (parsed.data.sizeUnit !== undefined) {
    updatePayload.size_unit = parsed.data.sizeUnit;
  }

  const { error } = await supabase
    .from("profiles")
    .upsert(updatePayload, { onConflict: "user_id" });

  if (error) {
    return NextResponse.json({ error: "Unable to update profile." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    phoneMasked: normalizedPhone !== undefined ? maskIndianMobile(normalizedPhone) : undefined,
    phoneVerified: false,
  });
}
