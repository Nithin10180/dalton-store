import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LANG_LABELS, STRINGS } from "../../src/lib/i18n";
import { MAX_REDEEM_RATIO, POINT_DEMO_VALUE_PAISE } from "../../src/lib/rewards";

describe("V3.2 i18n dictionaries & reward redemption cap", () => {
  it("provides complete EN/KN/HI strings and speech locales", () => {
    for (const code of ["en", "kn", "hi"] as const) {
      assert.ok(STRINGS[code].searchPlaceholder.length > 0);
      assert.ok(STRINGS[code].cart.length > 0);
      assert.ok(LANG_LABELS[code].speechLocale.endsWith("-IN"));
    }
  });

  it("caps demo reward redemption preview safely at 20% of post-coupon subtotal", () => {
    const subtotalPaise = 200000; // ₹2,000
    const maxDiscountPaise = Math.floor(subtotalPaise * MAX_REDEEM_RATIO);
    assert.equal(maxDiscountPaise, 40000); // ₹400 max
    const maxPts = Math.floor(maxDiscountPaise / POINT_DEMO_VALUE_PAISE);
    assert.equal(maxPts, 800);
  });
});
