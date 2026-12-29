import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export interface LocalOrderForCapture {
  mode: "demo" | "razorpay_test";
  providerOrderId: string | null;
  totalPaise: number;
  currency: string;
}

export interface ProviderPaymentPayload {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
  amount_refunded: number;
  refund_status: string | null;
}

const validId = (value: unknown, prefix: string): value is string =>
  typeof value === "string" &&
  value.startsWith(prefix) &&
  /^[A-Za-z0-9_]{5,80}$/.test(value) &&
  value.length > prefix.length;

function verifyHmacHex(
  bytes: string | Buffer,
  signature: unknown,
  secret: string | undefined
): boolean {
  if (
    typeof secret !== "string" ||
    !secret.trim() ||
    typeof signature !== "string" ||
    !/^[0-9a-f]{64}$/i.test(signature)
  ) {
    return false;
  }
  const computed = createHmac("sha256", secret).update(bytes).digest();
  const provided = Buffer.from(signature, "hex");
  if (computed.length !== provided.length) return false;
  return timingSafeEqual(computed, provided);
}

export function authenticCheckout(
  storedOrderId: string | null | undefined,
  reply: {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  },
  keySecret: string | undefined
): boolean {
  return (
    validId(storedOrderId, "order_") &&
    storedOrderId === reply?.razorpay_order_id &&
    validId(reply.razorpay_payment_id, "pay_") &&
    verifyHmacHex(
      `${storedOrderId}|${reply.razorpay_payment_id}`,
      reply.razorpay_signature,
      keySecret
    )
  );
}

export function authenticWebhook(
  rawBytes: Buffer,
  signature: string | null | undefined,
  webhookSecret: string | undefined
): boolean {
  return (
    Buffer.isBuffer(rawBytes) &&
    rawBytes.length > 0 &&
    verifyHmacHex(rawBytes, signature, webhookSecret)
  );
}

export function confirmedCapture(
  local: LocalOrderForCapture,
  payment: Partial<ProviderPaymentPayload> | null | undefined,
  paymentId: string
): boolean {
  return (
    local.mode === "razorpay_test" &&
    validId(local.providerOrderId, "order_") &&
    validId(paymentId, "pay_") &&
    payment?.id === paymentId &&
    payment?.order_id === local.providerOrderId &&
    Number.isSafeInteger(local.totalPaise) &&
    local.totalPaise > 0 &&
    payment?.amount === local.totalPaise &&
    local.currency === "INR" &&
    payment?.currency === "INR" &&
    payment?.status === "captured" &&
    payment?.captured === true &&
    payment?.amount_refunded === 0 &&
    payment?.refund_status == null
  );
}

export interface RazorpayOrderResult {
  id: string;
  amount: number;
  currency: "INR";
  key: string;
}

export function createTestGateway(
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof globalThis.fetch = globalThis.fetch
) {
  const key = env.RAZORPAY_KEY_ID?.trim() ?? "";
  const secret = env.RAZORPAY_KEY_SECRET?.trim() ?? "";

  if (env.PAYMENT_MODE !== "razorpay_test") {
    throw new Error("Razorpay test gateway cannot run unless PAYMENT_MODE=razorpay_test.");
  }
  if (/^rzp_live_/i.test(key)) {
    throw new Error("Live Razorpay keys are strictly forbidden.");
  }
  if (!/^rzp_test_[a-zA-Z0-9]+$/.test(key) || !secret) {
    throw new Error("Razorpay test settings are incomplete or incompatible.");
  }

  const authorization = `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`;

  async function call<T>(path: string, body?: Record<string, unknown>): Promise<T> {
    const res = await fetchFn(`https://api.razorpay.com/v1/${path}`, {
      method: body ? "POST" : "GET",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      throw new Error(`Razorpay test request failed with HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  return {
    async createOrder(totalPaise: number, receipt: string): Promise<RazorpayOrderResult> {
      if (
        !Number.isSafeInteger(totalPaise) ||
        totalPaise < 100 ||
        typeof receipt !== "string" ||
        !/^[a-zA-Z0-9_-]{1,40}$/.test(receipt)
      ) {
        throw new Error("Invalid order amount or receipt.");
      }
      const order = await call<{
        id?: string;
        amount?: number;
        currency?: string;
        receipt?: string;
      }>("orders", {
        amount: totalPaise,
        currency: "INR",
        receipt,
      });
      if (
        !validId(order?.id, "order_") ||
        order.amount !== totalPaise ||
        order.currency !== "INR" ||
        order.receipt !== receipt
      ) {
        throw new Error("Inspect the provider order before retrying.");
      }
      return {
        id: order.id,
        amount: order.amount,
        currency: "INR",
        key,
      };
    },
    async fetchPayment(paymentId: string): Promise<ProviderPaymentPayload> {
      if (!validId(paymentId, "pay_")) {
        throw new Error("Invalid payment ID.");
      }
      return call<ProviderPaymentPayload>(`payments/${paymentId}`);
    },
    async createRefund(paymentId: string, amountPaise: number) {
      if (!validId(paymentId, "pay_") || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
        throw new Error("Invalid refund parameters.");
      }
      return call<{ id: string; status: string; amount: number }>(
        `payments/${paymentId}/refund`,
        { amount: amountPaise }
      );
    },
  };
}
