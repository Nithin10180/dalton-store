import { NextResponse } from "next/server";
import { z } from "zod";
import { requireVerifiedAdmin } from "@/lib/auth";
import { getRuntimeConfig, isSameOriginWrite } from "@/lib/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const transitionSchema = z
  .object({
    orderId: z.string().uuid(),
    fulfilmentState: z.enum([
      "pending",
      "confirmed",
      "packed",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ]),
    markCodCollected: z.boolean().default(false),
    note: z.string().max(240).optional(),
  })
  .strict();

export async function GET() {
  const cfg = getRuntimeConfig();
  if (!cfg.supabasePublicConfigured) {
    return NextResponse.json({ error: "Connected Supabase storage not configured." }, { status: 503 });
  }
  const adminSession = await requireVerifiedAdmin();
  if (!adminSession) {
    return NextResponse.json({ error: "Admin access denied." }, { status: 403 });
  }
  if (!cfg.supabaseConfigured) {
    return NextResponse.json({ error: "Missing SUPABASE_SECRET_KEY." }, { status: 503 });
  }
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("orders")
    .select("id, order_ref, mode, is_simulated, payment_method, fulfilment_state, payment_state, total_paise, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
  }
  return NextResponse.json({ orders: data ?? [] });
}

export async function PATCH(request: Request) {
  if (!isSameOriginWrite(request)) {
    return NextResponse.json({ error: "Cross-origin write blocked." }, { status: 403 });
  }
  const cfg = getRuntimeConfig();
  if (!cfg.supabasePublicConfigured || !cfg.supabaseConfigured) {
    return NextResponse.json({ error: "Supabase admin API not configured." }, { status: 503 });
  }
  const adminSession = await requireVerifiedAdmin();
  if (!adminSession) {
    return NextResponse.json({ error: "Admin access denied." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = transitionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order transition." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("admin_transition_order", {
    p_actor_id: adminSession.userId,
    p_order_id: parsed.data.orderId,
    p_fulfilment_state: parsed.data.fulfilmentState,
    p_mark_cod_collected: parsed.data.markCodCollected,
    p_note: parsed.data.note ?? null,
  });

  if (error) {
    const status = error.message.includes("FORBIDDEN")
      ? 403
      : error.message.includes("CANNOT_MARK_NON_COD_CAPTURED")
        ? 409
        : 400;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ ok: true, result: data });
}
