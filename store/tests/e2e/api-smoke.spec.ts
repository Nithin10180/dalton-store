import { test, expect } from "@playwright/test";

test("Server API smoke checks: mode, quote parity, fail-closed demo guards, safe suggestions", async ({
  request,
}) => {
  // /api/mode reports demo with zero credentials
  const modeRes = await request.get("/api/mode");
  expect(modeRes.ok()).toBeTruthy();
  const modeJson = await modeRes.json();
  expect(modeJson.mode).toBe("demo");
  expect(modeJson.modeValid).toBe(true);

  // /api/checkout/quote recomputes exact paise server-side
  const q1 = await request.post("/api/checkout/quote", {
    data: {
      items: [{ sku: "DLT-032-03", quantity: 2 }],
      couponCode: "DALTON10",
      pinCode: "560068",
    },
  });
  expect(q1.ok()).toBeTruthy();
  const q1Json = await q1.json();
  expect(q1Json.quote.subtotalPaise).toBe(99800);
  expect(q1Json.quote.discountPaise).toBe(0);
  expect(q1Json.quote.totalPaise).toBe(99800);

  const q2 = await request.post("/api/checkout/quote", {
    data: {
      items: [
        { sku: "DLT-032-03", quantity: 2 },
        { sku: "DLT-054-01", quantity: 1 },
      ],
      couponCode: "DALTON10",
      pinCode: "560068",
    },
  });
  expect(q2.ok()).toBeTruthy();
  const q2Json = await q2.json();
  expect(q2Json.quote.subtotalPaise).toBe(219700);
  expect(q2Json.quote.discountPaise).toBe(21970);
  expect(q2Json.quote.totalPaise).toBe(197730);

  // Empty quote rejected
  const emptyRes = await request.post("/api/checkout/quote", {
    data: { items: [] },
  });
  expect(emptyRes.status()).toBe(400);

  // Connected order endpoint refuses to simulate a payment in demo mode
  const connectedOrder = await request.post("/api/checkout/orders", {
    data: { idempotencyKey: "test-12345678", items: [{ sku: "DLT-001-01", quantity: 1 }] },
  });
  expect(connectedOrder.status()).toBe(409);

  // Webhook endpoint is disabled in demo mode
  const wh = await request.post("/api/webhooks/razorpay", {
    data: "{}",
  });
  expect(wh.status()).toBe(503);

  // Empty search suggestions never surface sensitive products
  const suggestRes = await request.get("/api/search?mode=suggest&q=");
  expect(suggestRes.ok()).toBeTruthy();
  const suggestText = await suggestRes.text();
  expect(suggestText.toLowerCase()).not.toContain("condom");
  expect(suggestText.toLowerCase()).not.toContain("menstrual");

  // Connected auth & admin routes fail closed without session
  const adminApi = await request.get("/api/admin/orders");
  expect([401, 403]).toContain(adminApi.status());
  const profApi = await request.get("/api/account/profile");
  expect([401, 503]).toContain(profApi.status());
  const mergeApi = await request.post("/api/account/merge-guest", {
    data: { cart: [], saved: [] },
  });
  expect([401, 503]).toContain(mergeApi.status());
});
