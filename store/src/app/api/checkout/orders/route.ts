import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getRuntimeConfig, isSameOriginWrite } from "@/lib/config";
import { createTestGateway } from "@/lib/razorpay";
import { INDIAN_MOBILE_REGEX, INDIAN_PIN_REGEX, lookupDeliveryZone, formatEtaText } from "@/lib/serviceability";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MAX_QTY_PER_SKU } from "@/lib/pricing";

const orderSchema = z
  .object({
    idempotencyKey: z.string().min(8).max(120),
    intent: z.enum(["cart", "buy_now"]).default("cart"),
    paymentMethod: z.enum(["upi", "credit_card", "debit_card", "netbanking", "wallet", "cod"]),
    couponCode: z.string().max(32).optional().nullable(),
    items: z
      .array(
        z
          .object({
            sku: z.string().min(3).max(40),
            quantity: z.number().int().min(1).max(MAX_QTY_PER_SKU),
          })
          .strict()
      )
      .min(1)
      .max(50),
    address: z
      .object({
        label: z.enum(["Home", "Work", "Other"]),
        recipient: z.string().min(2).max(100),
        phone: z.string().regex(INDIAN_MOBILE_REGEX),
        line1: z.string().min(3).max(160),
        line2: z.string().max(160).optional(),
        locality: z.string().min(2).max(100),
        landmark: z.string().max(100).optional(),
        city: z.string().min(2).max(80),
        state: z.string().min(2).max(80),
        pinCode: z.string().regex(INDIAN_PIN_REGEX),
      })
      .strict(),
  })
  .strict();

export async function POST(request: Request) {
  if (!isSameOriginWrite(request)) {
    return NextResponse.json({ error: "Cross-origin write blocked." }, { status: 403 });
  }

  const cfg = getRuntimeConfig();
  if (!cfg.modeValid) {
    return NextResponse.json({ error: cfg.errorMessage }, { status: 503 });
  }

  // Never simulate a connected order via this endpoint when running in demo mode
  if (cfg.mode === "demo") {
    return NextResponse.json(
      {
        error:
          "Connected order creation is disabled in PAYMENT_MODE=demo. Use the clearly labelled offline demo checkout in the browser.",
        mode: "demo",
      },
      { status: 409 }
    );
  }

  if (!cfg.supabaseConfigured || !cfg.razorpayTestConfigured) {
    return NextResponse.json(
      {
        error: cfg.errorMessage,
        missingEnv: cfg.missingEnv,
        mode: "razorpay_test",
      },
      { status: 503 }
    );
  }

  const rawText = await request.text();
  if (rawText.length > 32_768) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid order request.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const delivery = lookupDeliveryZone(parsed.data.address.pinCode);
  if (!delivery.serviceable || !delivery.zone) {
    return NextResponse.json(
      { error: delivery.message },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Authentication client unavailable." }, { status: 503 });
  }
  const { data: userData, error: authError } = await supabase.auth.getUser();
  if (authError || !userData.user) {
    return NextResponse.json(
      { error: "Please sign in to place a Razorpay Test order." },
      { status: 401 }
    );
  }

  const admin = createSupabaseAdminClient();
  const normalizedFingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        intent: parsed.data.intent,
        paymentMethod: parsed.data.paymentMethod,
        couponCode: (parsed.data.couponCode ?? "").trim().toUpperCase(),
        items: [...parsed.data.items].sort((a, b) => a.sku.localeCompare(b.sku)),
        pinCode: parsed.data.address.pinCode,
      })
    )
    .digest("hex");

  const { data: rpcRows, error: rpcErr } = await admin.rpc("create_checkout_order", {
    p_user_id: userData.user.id,
    p_idempotency_key: parsed.data.idempotencyKey,
    p_request_fingerprint: normalizedFingerprint,
    p_mode: "razorpay_test",
    p_payment_method: parsed.data.paymentMethod,
    p_items: parsed.data.items,
    p_address_snapshot: parsed.data.address,
    p_eta_text: formatEtaText(delivery.zone),
    p_coupon_code: parsed.data.couponCode ?? null,
    p_hold_minutes: 15,
  });

  if (rpcErr || !rpcRows || !Array.isArray(rpcRows) || rpcRows.length === 0) {
    const code = rpcErr?.message ?? "ORDER_CREATION_FAILED";
    const status = code.includes("IDEMPOTENCY_CONFLICT")
      ? 409
      : code.includes("INSUFFICIENT_STOCK")
        ? 409
        : 400;
    return NextResponse.json({ error: code }, { status });
  }

  const created = rpcRows[0] as {
    order_id: string;
    order_ref: string;
    total_paise: number;
    replayed: boolean;
  };

  if (parsed.data.paymentMethod === "cod") {
    return NextResponse.json({
      orderId: created.order_id,
      orderRef: created.order_ref,
      totalPaise: Number(created.total_paise),
      paymentState: "cod_due",
      fulfilmentState: "confirmed",
      replayed: created.replayed,
    });
  }

  // Release DB locks before network call to Razorpay Orders API
  const gateway = createTestGateway();
  const rzpOrder = await gateway.createOrder(
    Number(created.total_paise),
    created.order_ref
  );

  await admin
    .from("orders")
    .update({ provider_order_id: rzpOrder.id, provider_order_claim_at: new Date().toISOString() })
    .eq("id", created.order_id)
    .is("provider_order_id", null);

  return NextResponse.json({
    orderId: created.order_id,
    orderRef: created.order_ref,
    totalPaise: Number(created.total_paise),
    currency: "INR",
    key: rzpOrder.key,
    razorpayOrderId: rzpOrder.id,
    replayed: created.replayed,
  });
}
