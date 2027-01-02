import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getRuntimeConfig } from "../../src/lib/config";
import { evaluatePasswordStrength, friendlyAuthError, safeRedirectPath } from "../../src/lib/auth-ui";
import { normalizeQueryTokens, parseIndianAmountRupees } from "../../src/lib/search";
import { appendRewardEntrySafe, calculateEarnedPoints, summarizeRewards } from "../../src/lib/rewards";
import { generateBudgetCombinations } from "../../src/lib/smart-budget";
import { answerDaltonAssist } from "../../src/lib/dalton-assist";
import { buildPersonalizedRecommendations } from "../../src/lib/recommendations";
import type { CatalogIndexItem } from "../../src/components/StoreProvider";

const SAMPLE_PRODUCTS: CatalogIndexItem[] = [
  {
    id: "DLT-001",
    slug: "wireless-headphones-dlt-001",
    title: "Studio Wireless Headphones Black",
    category: "Audio",
    subcategory: "Headphones",
    brand: "SoundLab",
    audience: "Unisex",
    pricePaise: 179900,
    mrpPaise: 299900,
    image: "/products/audio/headphones/dlt-001.webp",
    imageAlt: "Black wireless headphones",
    width: 600,
    height: 600,
    optionName: null,
    variants: [{ sku: "DLT-001-STD", label: "Standard", stock: 5 }],
  },
  {
    id: "DLT-014",
    slug: "wireless-keyboard-dlt-014",
    title: "Slim Wireless Keyboard",
    category: "Computers",
    subcategory: "Keyboards",
    brand: "KeyCraft",
    audience: "Unisex",
    pricePaise: 119900,
    mrpPaise: 189900,
    image: "/products/computers/keyboards/dlt-014.webp",
    imageAlt: "Slim wireless keyboard",
    width: 600,
    height: 600,
    optionName: null,
    variants: [{ sku: "DLT-014-STD", label: "Standard", stock: 10 }],
  },
  {
    id: "DLT-015",
    slug: "wireless-mouse-dlt-015",
    title: "Compact Wireless Mouse",
    category: "Computers",
    subcategory: "Mice",
    brand: "KeyCraft",
    audience: "Unisex",
    pricePaise: 59900,
    mrpPaise: 99900,
    image: "/products/computers/mice/dlt-015.webp",
    imageAlt: "Compact wireless mouse",
    width: 600,
    height: 600,
    optionName: null,
    variants: [{ sku: "DLT-015-STD", label: "Standard", stock: 8 }],
  },
];

describe("V3 Indian currency search parsing", () => {
  it("parses Indian rupee amounts, k shorthand, and lakh shorthand", () => {
    assert.equal(parseIndianAmountRupees("₹50,000"), 50000);
    assert.equal(parseIndianAmountRupees("50k"), 50000);
    assert.equal(parseIndianAmountRupees("1.5 lakh"), 150000);
    assert.equal(parseIndianAmountRupees("2k"), 2000);
  });

  it("extracts min/max budgets and inline sizes from natural queries", () => {
    const q1 = normalizeQueryTokens("Laptop under ₹50,000");
    assert.equal(q1.extractedMaxPricePaise, 5000000);
    assert.ok(q1.tokens.includes("laptop"));

    const q2 = normalizeQueryTokens("Laptop under 50k");
    assert.equal(q2.extractedMaxPricePaise, 5000000);

    const q3 = normalizeQueryTokens("Jeans between ₹1,000 and ₹2,000");
    assert.equal(q3.extractedMinPricePaise, 100000);
    assert.equal(q3.extractedMaxPricePaise, 200000);

    const q4 = normalizeQueryTokens("Laptop under 1 lakh");
    assert.equal(q4.extractedMaxPricePaise, 10000000);

    const q5 = normalizeQueryTokens("Black shirt size XL");
    assert.equal(q5.extractedSize, "XL");

    const q6 = normalizeQueryTokens("Women's shoes size 6");
    assert.equal(q6.extractedSize, "UK 6");
  });
});

describe("V3 Auth provider flags & UI helpers", () => {
  it("tracks independent provider flags safely without live keys", () => {
    const cfg = getRuntimeConfig({
      PAYMENT_MODE: "demo",
      NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: "true",
      NEXT_PUBLIC_GITHUB_AUTH_ENABLED: "false",
      NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED: "true",
      NEXT_PUBLIC_TOTP_MFA_ENABLED: "true",
    });
    assert.equal(cfg.googleAuthEnabled, true);
    assert.equal(cfg.githubAuthEnabled, false);
    assert.equal(cfg.microsoftAuthEnabled, true);
    assert.equal(cfg.totpMfaEnabled, true);
    assert.equal(cfg.emailMagicLinkEnabled, false);
  });

  it("validates password strength and open-redirect protection", () => {
    assert.equal(evaluatePasswordStrength("abc").label, "Too short");
    assert.equal(evaluatePasswordStrength("Dalton#2026").label, "Strong");
    assert.equal(safeRedirectPath("https://evil.test"), "/account");
    assert.equal(safeRedirectPath("//evil.test"), "/account");
    assert.equal(safeRedirectPath("/checkout"), "/checkout");
    assert.ok(friendlyAuthError("access_denied").toLowerCase().includes("cancelled"));
  });
});

describe("V3 Rewards ledger (duplicate-safe)", () => {
  it("prevents duplicate credits for identical eventKey and computes tiers", () => {
    const earned = calculateEarnedPoints(219700); // ₹2,197 => floor(2197/100)*2 = 42 pts
    assert.equal(earned, 42);
    const first = appendRewardEntrySafe([], {
      id: "r1",
      eventKey: "order-earn:o1",
      pointsDelta: 350,
      reason: "Test order",
      createdAt: "2026-01-01T00:00:00Z",
    });
    assert.equal(first.applied, true);
    const dup = appendRewardEntrySafe(first.ledger, {
      id: "r2",
      eventKey: "order-earn:o1",
      pointsDelta: 350,
      reason: "Duplicate retry",
      createdAt: "2026-01-01T00:00:01Z",
    });
    assert.equal(dup.applied, false);
    const summary = summarizeRewards(dup.ledger);
    assert.equal(summary.pointsBalance, 350);
    assert.equal(summary.tier, "Silver");
  });
});

describe("V3 Smart Budget, DALTON Assist, and Recommendations", () => {
  it("never exceeds the selected Smart Budget cap", () => {
    const result = generateBudgetCombinations({
      products: SAMPLE_PRODUCTS,
      preset: {
        id: "desk",
        label: "Desk",
        defaultBudgetPaise: 200000,
        slots: [
          { label: "Keyboard", keywords: ["keyboard"], required: true },
          { label: "Mouse", keywords: ["mouse"], required: true },
        ],
      },
      budgetPaise: 200000,
    });
    assert.ok(result.combos.length >= 1);
    for (const c of result.combos) {
      assert.ok(c.totalPaise <= 200000);
    }
  });

  it("grounds DALTON Assist answers strictly in catalogue items and rules", () => {
    const hit = answerDaltonAssist({
      message: "Suggest headphones under ₹2,000",
      products: SAMPLE_PRODUCTS,
      cartLines: [],
      orders: [],
      disabledCoupons: new Set(),
    });
    assert.equal(hit.products[0]?.id, "DLT-001");

    const policy = answerDaltonAssist({
      message: "Explain the return policy",
      products: SAMPLE_PRODUCTS,
      cartLines: [],
      orders: [],
      disabledCoupons: new Set(),
    });
    assert.equal(policy.intent, "policy");
  });

  it("generates explained recommendations without duplicating viewed items", () => {
    const recs = buildPersonalizedRecommendations({
      products: SAMPLE_PRODUCTS,
      recentlyViewedIds: ["DLT-014"],
      savedIds: [],
      cartProductIds: [],
      limit: 5,
    });
    assert.ok(recs.some((r) => r.product.id === "DLT-015"));
    assert.ok(recs.every((r) => r.product.id !== "DLT-014"));
  });
});
