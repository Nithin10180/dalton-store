import test from "node:test";
import assert from "node:assert/strict";
import { calculateQuote } from "../../src/lib/pricing";
import { formatINR, discountPercent } from "../../src/lib/currency";
import { lookupDeliveryZone } from "../../src/lib/serviceability";

test("DLT-032 twice at ₹499 misses DALTON10 by ₹1; adding DLT-054 yields ₹1,977.30", () => {
  const twoTees = [
    { category: "Fashion", pricePaise: 49900, mrpPaise: 89900, quantity: 2 },
  ];
  const q1 = calculateQuote(twoTees, "DALTON10");
  assert.equal(q1.subtotalPaise, 99800);
  assert.equal(q1.discountPaise, 0);
  assert.equal(q1.couponCode, "");
  assert.equal(q1.shippingPaise, 0);
  assert.equal(q1.totalPaise, 99800);
  const dalton10Eval = q1.evaluations.find((e) => e.code === "DALTON10");
  assert.equal(dalton10Eval?.shortfallPaise, 100);
  assert.match(dalton10Eval?.reason ?? "", /₹1/);

  const withBackpack = [
    ...twoTees,
    { category: "Accessories", pricePaise: 119900, mrpPaise: 199900, quantity: 1 },
  ];
  const q2 = calculateQuote(withBackpack, "dalton10 ");
  assert.equal(q2.subtotalPaise, 219700);
  assert.equal(q2.couponCode, "DALTON10");
  assert.equal(q2.discountPaise, 21970);
  assert.equal(q2.shippingPaise, 0);
  assert.equal(q2.totalPaise, 197730);
  assert.equal(formatINR(q2.totalPaise), "₹1,977.30");
});

test("Master brief exact examples: DLT-001, DLT-040x2, DLT-033, DLT-067+069, DLT-008", () => {
  // DLT-001 at ₹1,999 with DALTON10 -> ₹1,799.10 (179910 paise)
  const dlt001 = calculateQuote(
    [{ category: "Audio", pricePaise: 199900, mrpPaise: 349900, quantity: 1 }],
    "DALTON10"
  );
  assert.equal(dlt001.totalPaise, 179910);
  assert.equal(formatINR(dlt001.totalPaise), "₹1,799.10");

  // Two DLT-040 track pants at ₹749 each -> ₹1,348.20 after DALTON10
  const dlt040 = calculateQuote(
    [{ category: "Fashion", pricePaise: 74900, mrpPaise: 129900, quantity: 2 }],
    "DALTON10"
  );
  assert.equal(dlt040.subtotalPaise, 149800);
  assert.equal(dlt040.totalPaise, 134820);
  assert.equal(formatINR(dlt040.totalPaise), "₹1,348.20");

  // One DLT-033 T-shirt at ₹399 -> ₹448 delivered (DALTON10 ineligible)
  const dlt033 = calculateQuote(
    [{ category: "Fashion", pricePaise: 39900, mrpPaise: 69900, quantity: 1 }],
    "DALTON10"
  );
  assert.equal(dlt033.discountPaise, 0);
  assert.equal(dlt033.shippingPaise, 4900);
  assert.equal(dlt033.totalPaise, 44800);
  assert.equal(formatINR(dlt033.totalPaise), "₹448");

  // DLT-067 + DLT-069 = ₹2,198. PLAY150 gives ₹2,048. DALTON10 gives ₹1,978.20 and is recommended
  const sports = [
    { category: "Sports", pricePaise: 129900, mrpPaise: 199900, quantity: 1 },
    { category: "Sports", pricePaise: 89900, mrpPaise: 149900, quantity: 1 },
  ];
  const playQ = calculateQuote(sports, "PLAY150");
  assert.equal(playQ.subtotalPaise, 219800);
  assert.equal(playQ.totalPaise, 204800);
  assert.equal(playQ.bestCoupon?.code, "DALTON10");
  const daltonQ = calculateQuote(sports, "DALTON10");
  assert.equal(daltonQ.totalPaise, 197820);
  assert.equal(formatINR(daltonQ.totalPaise), "₹1,978.20");

  // DLT-008 at ₹38,990 -> WORK500 gives ₹38,490; DALTON10 caps at ₹300
  const laptop = [
    { category: "Computers", pricePaise: 3899000, mrpPaise: 4799000, quantity: 1 },
  ];
  const workQ = calculateQuote(laptop, "WORK500");
  assert.equal(workQ.totalPaise, 3849000);
  assert.equal(formatINR(workQ.totalPaise), "₹38,490");
  assert.equal(workQ.bestCoupon?.code, "WORK500");
  const capQ = calculateQuote(laptop, "DALTON10");
  assert.equal(capQ.discountPaise, 30000);
  assert.equal(capQ.totalPaise, 3869000);
});

test("Empty cart has zero shipping and zero total; delivery checked before coupon", () => {
  const empty = calculateQuote([], "DALTON10");
  assert.equal(empty.subtotalPaise, 0);
  assert.equal(empty.shippingPaise, 0);
  assert.equal(empty.discountPaise, 0);
  assert.equal(empty.totalPaise, 0);

  // Delivery threshold: ₹499 subtotal gets free delivery even if coupon reduces payable below ₹499
  const boundary = calculateQuote(
    [{ category: "Sports", pricePaise: 149900, mrpPaise: 199900, quantity: 1 }],
    "PLAY150"
  );
  assert.equal(boundary.shippingPaise, 0);
  assert.equal(boundary.discountPaise, 15000);
  assert.equal(boundary.totalPaise, 134900);
});

test("discountPercent floors savings percentage and PIN lookup validates sample zones", () => {
  assert.equal(discountPercent(349900, 199900), 42);
  assert.equal(lookupDeliveryZone("560068").serviceable, true);
  assert.equal(lookupDeliveryZone("060068").validFormat, false);
  assert.equal(lookupDeliveryZone("999999").serviceable, false);
});

test("Exact coupon thresholds (below, exact, above), caps, disabled codes, and single-coupon rule", () => {
  // DALTON10: ₹998.99 misses by 1 paisa, ₹999 gives ₹99.90, ₹3,000 hits ₹300 cap, ₹3,500 stays capped at ₹300
  assert.equal(
    calculateQuote([{ category: "Fashion", pricePaise: 99899, mrpPaise: 120000, quantity: 1 }], "DALTON10").discountPaise,
    0
  );
  assert.equal(
    calculateQuote([{ category: "Fashion", pricePaise: 99900, mrpPaise: 120000, quantity: 1 }], "dalton10").discountPaise,
    9990
  );
  assert.equal(
    calculateQuote([{ category: "Fashion", pricePaise: 99901, mrpPaise: 120000, quantity: 1 }], "DALTON10").discountPaise,
    9990 // floor(99901 * 0.1) = 9990
  );
  assert.equal(
    calculateQuote([{ category: "Fashion", pricePaise: 300000, mrpPaise: 350000, quantity: 1 }], "DALTON10").discountPaise,
    30000
  );
  assert.equal(
    calculateQuote([{ category: "Fashion", pricePaise: 350000, mrpPaise: 400000, quantity: 1 }], "DALTON10").discountPaise,
    30000
  );

  // PLAY150: Sports scoped ₹1,498.99 misses, ₹1,499 hits ₹150, non-Sports ₹2,000 misses
  assert.equal(
    calculateQuote([{ category: "Sports", pricePaise: 149899, mrpPaise: 199900, quantity: 1 }], "PLAY150").discountPaise,
    0
  );
  assert.equal(
    calculateQuote([{ category: "Sports", pricePaise: 149900, mrpPaise: 199900, quantity: 1 }], "PLAY150").discountPaise,
    15000
  );
  assert.equal(
    calculateQuote([{ category: "Fashion", pricePaise: 200000, mrpPaise: 250000, quantity: 1 }], "PLAY150").discountPaise,
    0
  );

  // WORK500: Computers scoped ₹9,998.99 misses, ₹9,999 hits ₹500, Audio ₹15,000 misses
  assert.equal(
    calculateQuote([{ category: "Computers", pricePaise: 999899, mrpPaise: 1200000, quantity: 1 }], "WORK500").discountPaise,
    0
  );
  assert.equal(
    calculateQuote([{ category: "Computers", pricePaise: 999900, mrpPaise: 1200000, quantity: 1 }], "WORK500").discountPaise,
    50000
  );
  assert.equal(
    calculateQuote([{ category: "Audio", pricePaise: 1500000, mrpPaise: 1800000, quantity: 1 }], "WORK500").discountPaise,
    0
  );

  // Disabled coupon rejected cleanly & never stacked
  const disabled = calculateQuote(
    [{ category: "Computers", pricePaise: 1500000, mrpPaise: 1800000, quantity: 1 }],
    "WORK500",
    new Set(["WORK500"])
  );
  assert.equal(disabled.discountPaise, 0);
  assert.equal(disabled.couponCode, "");
  assert.equal(disabled.bestCoupon?.code, "DALTON10");
});
