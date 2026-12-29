import { NextResponse } from "next/server";
import { z } from "zod";
import { getRuntimeConfig, isSameOriginWrite } from "@/lib/config";
import {
  authenticCheckout,
  confirmedCapture,
  createTestGateway,
} from "@/lib/razorpay";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const verifySchema = z
  .object({
    orderId: z.string().uuid(),
    razorpay_order_id: z.string().min(6).max(80),
    razorpay_payment_id: z.string().min(6).max(80),
    razorpay_signature: z.string().regex(/^[0-9a-f]{64}$/i),
  })
  .strict();

export async function POST(request: Request) {
  if (!isSameOriginWrite(request)) {
    return NextResponse.json({ error: "Cross-origin write blocked." }, { status: 403 });
  }
  const cfg = getRuntimeConfig();
  if (cfg.mode !== "razorpay_test" || !cfg.razorpayTestConfigured || !cfg.supabaseConfigured) {
    return NextResponse.json(
      { error: "Razorpay Test verification is not enabled in this environment." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification payload." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const userRes = await supabase?.auth.getUser();
  const user = userRes?.data.user;
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select("id, user_id, mode, provider_order_id, total_paise, currency, payment_state")
    .eq("id", parsed.data.orderId)
    .single();

  if (error || !order || order.user_id !== user.id) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const sigValid = authenticCheckout(
    order.provider_order_id,
    parsed.data,
    process.env.RAZORPAY_KEY_SECRET
  );
  if (!sigValid) {
    return NextResponse.json({ error: "Invalid payment signature." }, { status: 400 });
  }

  const gateway = createTestGateway();
  const payment = await gateway.fetchPayment(parsed.data.razorpay_payment_id);
  const captured = confirmedCapture(
    {
      mode: order.mode,
      providerOrderId: order.provider_order_id,
      totalPaise: Number(order.total_paise),
      currency: order.currency,
    },
    payment,
    parsed.data.razorpay_payment_id
  );

  const outcome = captured
    ? "captured"
    : payment.status === "authorized"
      ? "authorized"
      : "failed";

  const { data: settled, error: settleErr } = await admin.rpc(
    "settle_razorpay_payment",
    {
      p_order_id: order.id,
      p_provider_order_id: order.provider_order_id,
      p_provider_payment_id: payment.id,
      p_event_id: `verify:${payment.id}:${outcome}`,
      p_outcome: outcome,
      p_amount_paise: payment.amount,
      p_currency: payment.currency,
    }
  );

  if (settleErr) {
    return NextResponse.json({ error: "Unable to record settlement." }, { status: 500 });
  }

  return NextResponse.json({ outcome, settlement: settled });
}
