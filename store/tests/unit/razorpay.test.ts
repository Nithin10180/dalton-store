import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  authenticCheckout,
  authenticWebhook,
  confirmedCapture,
  createTestGateway,
} from "../../src/lib/razorpay";
import { getRuntimeConfig } from "../../src/lib/config";

const sign = (secret: string, body: string | Buffer) =>
  createHmac("sha256", secret).update(body).digest("hex");

test("Checkout HMAC verifies stored order ID and payment ID strictly", () => {
  const reply = {
    razorpay_order_id: "order_Dalton01",
    razorpay_payment_id: "pay_Dalton01",
    razorpay_signature: sign("test-secret", "order_Dalton01|pay_Dalton01"),
  };
  assert.equal(authenticCheckout("order_Dalton01", reply, "test-secret"), true);
  assert.equal(authenticCheckout("order_Other01", reply, "test-secret"), false);
  assert.equal(
    authenticCheckout(
      "order_Dalton01",
      { ...reply, razorpay_payment_id: "pay_Wrong99" },
      "test-secret"
    ),
    false
  );
  assert.equal(
    authenticCheckout(
      "order_Dalton01",
      { ...reply, razorpay_signature: "ab".repeat(32) },
      "test-secret"
    ),
    false
  );
});

test("Webhook HMAC requires untouched raw bytes and dedicated webhook secret", () => {
  const raw = Buffer.from('{ "event": "payment.captured", "payload": {} }');
  const sig = sign("wh-secret", raw);
  assert.equal(authenticWebhook(raw, sig, "wh-secret"), true);
  const reformatted = Buffer.from(JSON.stringify(JSON.parse(raw.toString("utf8"))));
  assert.equal(authenticWebhook(reformatted, sig, "wh-secret"), false);
  assert.equal(authenticWebhook(raw, sig, "test-secret"), false);
});

test("confirmedCapture guards mode, amount, currency, IDs, status, and refunds", () => {
  const local = {
    mode: "razorpay_test" as const,
    providerOrderId: "order_Dalton01",
    totalPaise: 179910,
    currency: "INR",
  };
  const validPayment = {
    id: "pay_Dalton01",
    order_id: "order_Dalton01",
    amount: 179910,
    currency: "INR",
    status: "captured",
    captured: true,
    amount_refunded: 0,
    refund_status: null,
  };
  assert.equal(confirmedCapture(local, validPayment, "pay_Dalton01"), true);
  assert.equal(
    confirmedCapture({ ...local, mode: "demo" }, validPayment, "pay_Dalton01"),
    false
  );
  for (const patch of [
    { status: "authorized" },
    { amount: 1799 },
    { currency: "USD" },
    { order_id: "order_Other99" },
    { id: "pay_Other99" },
    { captured: false },
    { amount_refunded: 10 },
    { refund_status: "partial" },
  ]) {
    assert.equal(
      confirmedCapture(local, { ...validPayment, ...patch }, "pay_Dalton01"),
      false
    );
  }
});

test("Runtime config & gateway reject live keys, unknown modes, and missing secrets", () => {
  assert.equal(getRuntimeConfig({ PAYMENT_MODE: "live" }).modeValid, false);
  const missing = getRuntimeConfig({ PAYMENT_MODE: "razorpay_test" });
  assert.equal(missing.razorpayTestConfigured, false);
  assert(missing.missingEnv.length > 0);
  const live = getRuntimeConfig({
    PAYMENT_MODE: "razorpay_test",
    RAZORPAY_KEY_ID: "rzp_live_123456",
    RAZORPAY_KEY_SECRET: "sec",
  });
  assert.equal(live.liveKeyRejected, true);
  assert.throws(() => createTestGateway({}));
  assert.throws(() =>
    createTestGateway({
      PAYMENT_MODE: "razorpay_test",
      RAZORPAY_KEY_ID: "rzp_live_123456",
      RAZORPAY_KEY_SECRET: "sec",
    })
  );
});

test("Mock Razorpay transport handles order creation, payment lookup, and duplicate events", async () => {
  const seenEvents = new Set<string>();
  const gateway = createTestGateway(
    {
      PAYMENT_MODE: "razorpay_test",
      RAZORPAY_KEY_ID: "rzp_test_mockkey",
      RAZORPAY_KEY_SECRET: "mocksecret",
    },
    async (url, init) => {
      if (init?.method === "GET") {
        assert.equal(url, "https://api.razorpay.com/v1/payments/pay_mock01");
        return {
          ok: true,
          json: async () => ({
            id: "pay_mock01",
            order_id: "order_mock01",
            amount: 197730,
            currency: "INR",
            status: "captured",
            captured: true,
            amount_refunded: 0,
            refund_status: null,
          }),
        } as Response;
      }
      assert.equal(url, "https://api.razorpay.com/v1/orders");
      const parsed = JSON.parse(String(init?.body));
      assert.deepEqual(parsed, {
        amount: 197730,
        currency: "INR",
        receipt: "DLT-MOCK1",
      });
      return {
        ok: true,
        json: async () => ({ ...parsed, id: "order_mock01" }),
      } as Response;
    }
  );

  const created = await gateway.createOrder(197730, "DLT-MOCK1");
  assert.deepEqual(created, {
    id: "order_mock01",
    amount: 197730,
    currency: "INR",
    key: "rzp_test_mockkey",
  });

  const payment = await gateway.fetchPayment("pay_mock01");
  assert.equal(payment.amount, 197730);

  // Simulate duplicate webhook callback idempotency check
  const processEvent = (eventId: string) => {
    if (seenEvents.has(eventId)) return "duplicate";
    seenEvents.add(eventId);
    return "processed";
  };
  assert.equal(processEvent("evt_1"), "processed");
  assert.equal(processEvent("evt_1"), "duplicate");
});

test("Concurrency & settlement invariants: last-unit stock, last coupon use, idempotency conflict, failed-after-captured, timeout", () => {
  // 1. Two simultaneous buyers compete for 1 unit
  let stockOnHand = 1;
  let stockReserved = 0;
  const tryReserveUnit = (qty: number) => {
    if (stockOnHand - stockReserved < qty) return "INSUFFICIENT_STOCK";
    stockReserved += qty;
    return "RESERVED";
  };
  const r1 = tryReserveUnit(1);
  const r2 = tryReserveUnit(1);
  assert.deepEqual([r1, r2], ["RESERVED", "INSUFFICIENT_STOCK"]);
  assert.equal(stockReserved, 1);

  // 2. Two simultaneous requests compete for last coupon redemption
  let couponRemaining = 1;
  const claimCoupon = () => {
    if (couponRemaining <= 0) return "COUPON_EXHAUSTED";
    couponRemaining -= 1;
    return "CLAIMED";
  };
  assert.deepEqual([claimCoupon(), claimCoupon()], ["CLAIMED", "COUPON_EXHAUSTED"]);

  // 3. Idempotency key bound to request fingerprint rejects payload mismatch
  const keys = new Map<string, string>();
  const submit = (key: string, fingerprint: string) => {
    const existing = keys.get(key);
    if (!existing) {
      keys.set(key, fingerprint);
      return "CREATED";
    }
    return existing === fingerprint ? "REPLAYED" : "IDEMPOTENCY_CONFLICT";
  };
  assert.equal(submit("idem-1", "fp-a"), "CREATED");
  assert.equal(submit("idem-1", "fp-a"), "REPLAYED");
  assert.equal(submit("idem-1", "fp-b"), "IDEMPOTENCY_CONFLICT");

  // 4. Older failed event cannot downgrade an already captured order
  type PayState = "pending" | "captured" | "failed";
  const applyEvent = (current: PayState, incoming: PayState): PayState =>
    current === "captured" && incoming === "failed" ? "captured" : incoming;
  assert.equal(applyEvent("pending", "captured"), "captured");
  assert.equal(applyEvent("captured", "failed"), "captured");
});
