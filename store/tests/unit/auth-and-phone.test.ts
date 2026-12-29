import test from "node:test";
import assert from "node:assert/strict";
import { maskIndianMobile, normalizeIndianMobile } from "../../src/lib/phone";
import { getRuntimeConfig } from "../../src/lib/config";

test("normalizeIndianMobile handles 10-digit and +91 forms and rejects invalid values", () => {
  assert.equal(normalizeIndianMobile("9845012345"), "9845012345");
  assert.equal(normalizeIndianMobile("+91 98450 12345"), "9845012345");
  assert.equal(normalizeIndianMobile("+91-9845012345"), "9845012345");
  assert.equal(normalizeIndianMobile("09845012345"), "9845012345");
  assert.equal(normalizeIndianMobile("5845012345"), null);
  assert.equal(normalizeIndianMobile("12345"), null);
  assert.equal(maskIndianMobile("+91 98450 12345"), "+91 ••••••2345");
});

test("storageMode and paymentMode stay cleanly separated", () => {
  const localOnly = getRuntimeConfig({ PAYMENT_MODE: "demo" });
  assert.equal(localOnly.storageMode, "local");
  assert.equal(localOnly.mode, "demo");

  const connectedDemo = getRuntimeConfig({
    PAYMENT_MODE: "demo",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
  });
  assert.equal(connectedDemo.storageMode, "supabase");
  assert.equal(connectedDemo.mode, "demo");
  assert.equal(connectedDemo.razorpayTestConfigured, false);
  assert.equal(connectedDemo.googleAuthEnabled, false);
});
