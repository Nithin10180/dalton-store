import { NextResponse } from "next/server";
import { getRuntimeConfig } from "@/lib/config";
import { authenticWebhook } from "@/lib/razorpay";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const MAX_WEBHOOK_BYTES = 262_144; // 256 KB cap

/**
 * Signed machine endpoint for Razorpay Test webhooks.
 * Reads raw untouched request bytes before JSON parsing and validates
 * X-Razorpay-Signature against RAZORPAY_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  const cfg = getRuntimeConfig();
  if (cfg.mode !== "razorpay_test" || !cfg.razorpayTestConfigured || !cfg.supabaseConfigured) {
    return NextResponse.json(
      { error: "Razorpay Test webhook endpoint is disabled." },
      { status: 503 }
    );
  }

  const arrayBuf = await request.arrayBuffer();
  if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: "Invalid payload size." }, { status: 400 });
  }

  const rawBytes = Buffer.from(arrayBuf);
  const signature = request.headers.get("x-razorpay-signature");
  const eventId = request.headers.get("x-razorpay-event-id");

  if (!authenticWebhook(rawBytes, signature, process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  if (!eventId || eventId.length > 160) {
    return NextResponse.json({ error: "Missing x-razorpay-event-id header." }, { status: 400 });
  }

  let payload: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          status?: string;
        };
      };
    };
  };
  try {
    payload = JSON.parse(rawBytes.toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Malformed webhook JSON." }, { status: 400 });
  }

  const eventName = payload.event ?? "";
  const paymentEntity = payload.payload?.payment?.entity;
  if (!paymentEntity?.order_id || !paymentEntity.id) {
    return NextResponse.json({ status: "ignored_unsupported_event" });
  }

  const outcome =
    eventName === "payment.captured" || eventName === "order.paid"
      ? "captured"
      : eventName === "payment.failed"
        ? "failed"
        : eventName === "payment.authorized"
          ? "authorized"
          : null;

  if (!outcome) {
    return NextResponse.json({ status: "ignored_event", event: eventName });
  }

  const admin = createSupabaseAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id")
    .eq("provider_order_id", paymentEntity.order_id)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ status: "order_not_found" }, { status: 202 });
  }

  const { data, error } = await admin.rpc("settle_razorpay_payment", {
    p_order_id: order.id,
    p_provider_order_id: paymentEntity.order_id,
    p_provider_payment_id: paymentEntity.id,
    p_event_id: eventId,
    p_outcome: outcome,
    p_amount_paise: paymentEntity.amount ?? 0,
    p_currency: paymentEntity.currency ?? "INR",
  });

  if (error) {
    return NextResponse.json({ error: "Webhook processing retry required." }, { status: 500 });
  }

  return NextResponse.json({ status: "ok", result: data });
}
