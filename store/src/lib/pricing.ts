import { formatINR } from "./currency";
import type {
  CouponEvaluation,
  KitDefinition,
  PricedItem,
  PriceQuote,
} from "./types";

export const FREE_SHIPPING_THRESHOLD_PAISE = 49900; // ₹499
export const STANDARD_SHIPPING_PAISE = 4900; // ₹49
export const MAX_QTY_PER_SKU = 10;

export const COUPON_RULES = [
  {
    code: "DALTON10",
    label: "10% off orders ₹999+",
    description: "10% off selling subtotal from ₹999, capped at ₹300.",
    minSubtotalPaise: 99900,
    scopedDepartment: null,
  },
  {
    code: "PLAY150",
    label: "₹150 off Sports ₹1,499+",
    description: "₹150 off Sports subtotal of ₹1,499 or more.",
    minSubtotalPaise: 149900,
    scopedDepartment: "Sports",
  },
  {
    code: "WORK500",
    label: "₹500 off Computers ₹9,999+",
    description: "₹500 off Computers subtotal of ₹9,999 or more.",
    minSubtotalPaise: 999900,
    scopedDepartment: "Computers",
  },
] as const;

export const CURATED_KITS: KitDefinition[] = [
  {
    id: "desk-reset",
    name: "Desk Reset",
    tagline: "Mouse, slim keyboard, and pivot task lamp.",
    productIds: ["DLT-011", "DLT-014", "DLT-089"],
  },
  {
    id: "match-day",
    name: "Match Day",
    tagline: "Street cricket starter kit and insulated steel bottle.",
    productIds: ["DLT-067", "DLT-079"],
  },
  {
    id: "yoga-corner",
    name: "Yoga Corner",
    tagline: "Yoga mat, balance blocks, and recovery foam roller.",
    productIds: ["DLT-076", "DLT-081", "DLT-080"],
  },
];

export const HERO_CAMPAIGN_IDS = [
  "DLT-001",
  "DLT-047",
  "DLT-014",
  "DLT-026",
  "DLT-008",
  "DLT-020",
  "DLT-070",
  "DLT-090",
] as const;
export const FEATURED_LEAD_IDS = [
  "DLT-047",
  "DLT-014",
  "DLT-029",
  "DLT-019",
  "DLT-055",
  "DLT-003",
  "DLT-008",
  "DLT-067",
  "DLT-079",
  "DLT-089",
  "DLT-002",
  "DLT-049",
  "DLT-032",
  "DLT-001",
  "DLT-054",
  "DLT-072",
  "DLT-012",
  "DLT-090",
  "DLT-007",
  "DLT-027",
  "DLT-031",
  "DLT-060",
  "DLT-023",
  "DLT-048",
  "DLT-081",
] as const;

export const LOW_RES_IDS = new Set(["DLT-358", "DLT-372"]);

export function isSensitiveProduct(input: {
  category?: string;
  subcategory?: string;
  productType?: string;
  title?: string;
}): boolean {
  const hay = `${input.subcategory ?? ""} ${input.productType ?? ""} ${input.title ?? ""}`.toLowerCase();
  if (input.category === "Innerwear") return true;
  return /\b(condom|condoms|period|menstrual|tampon|sanitary|pad|pads|cup|intimate)\b/.test(
    hay
  );
}

export function normalizeCouponCode(raw?: string | null): string {
  return (raw ?? "").trim().toUpperCase();
}

export function evaluateCouponCode(
  codeRaw: string,
  subtotalPaise: number,
  sportsSubtotalPaise: number,
  computersSubtotalPaise: number,
  disabledCodes: Set<string> = new Set()
): CouponEvaluation {
  const code = normalizeCouponCode(codeRaw);
  const rule = COUPON_RULES.find((r) => r.code === code);
  if (!rule) {
    return {
      code,
      label: code,
      description: "Unknown coupon code.",
      eligible: false,
      discountPaise: 0,
      shortfallPaise: 0,
      reason: "That code is not valid. See available offers.",
      scopedDepartment: null,
    };
  }
  if (disabledCodes.has(rule.code)) {
    return {
      code: rule.code,
      label: rule.label,
      description: rule.description,
      eligible: false,
      discountPaise: 0,
      shortfallPaise: 0,
      reason: `${rule.code} is currently paused in demo admin.`,
      scopedDepartment: rule.scopedDepartment,
    };
  }

  if (rule.code === "DALTON10") {
    const shortfall = Math.max(0, rule.minSubtotalPaise - subtotalPaise);
    const eligible = subtotalPaise >= rule.minSubtotalPaise;
    const discountPaise = eligible
      ? Math.min(Math.floor(subtotalPaise / 10), 30000)
      : 0;
    return {
      code: rule.code,
      label: rule.label,
      description: rule.description,
      eligible,
      discountPaise,
      shortfallPaise: shortfall,
      reason: eligible
        ? `Save ${formatINR(discountPaise)} (10% off${discountPaise === 30000 ? ", capped at ₹300" : ""}).`
        : `Add ${formatINR(shortfall)} more to unlock DALTON10 (min ₹999).`,
      scopedDepartment: null,
    };
  }

  if (rule.code === "PLAY150") {
    const shortfall = Math.max(0, rule.minSubtotalPaise - sportsSubtotalPaise);
    const eligible = sportsSubtotalPaise >= rule.minSubtotalPaise;
    return {
      code: rule.code,
      label: rule.label,
      description: rule.description,
      eligible,
      discountPaise: eligible ? 15000 : 0,
      shortfallPaise: shortfall,
      reason: eligible
        ? "Save ₹150 on your Sports items."
        : `Add ${formatINR(shortfall)} more in Sports to unlock PLAY150 (min ₹1,499).`,
      scopedDepartment: "Sports",
    };
  }

  const shortfall = Math.max(0, rule.minSubtotalPaise - computersSubtotalPaise);
  const eligible = computersSubtotalPaise >= rule.minSubtotalPaise;
  return {
    code: rule.code,
    label: rule.label,
    description: rule.description,
    eligible,
    discountPaise: eligible ? 50000 : 0,
    shortfallPaise: shortfall,
    reason: eligible
      ? "Save ₹500 on your Computers items."
      : `Add ${formatINR(shortfall)} more in Computers to unlock WORK500 (min ₹9,999).`,
    scopedDepartment: "Computers",
  };
}

export function calculateQuote(
  items: Pick<PricedItem, "category" | "pricePaise" | "mrpPaise" | "quantity">[],
  requestedCouponRaw?: string | null,
  disabledCodes: Set<string> = new Set()
): PriceQuote {
  let mrpPaise = 0;
  let subtotalPaise = 0;
  let sportsSubtotalPaise = 0;
  let computersSubtotalPaise = 0;

  for (const item of items) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) continue;
    const lineSell = item.pricePaise * item.quantity;
    const lineMrp = item.mrpPaise * item.quantity;
    subtotalPaise += lineSell;
    mrpPaise += lineMrp;
    if (item.category === "Sports") sportsSubtotalPaise += lineSell;
    if (item.category === "Computers") computersSubtotalPaise += lineSell;
  }

  const evaluations = COUPON_RULES.map((rule) =>
    evaluateCouponCode(
      rule.code,
      subtotalPaise,
      sportsSubtotalPaise,
      computersSubtotalPaise,
      disabledCodes
    )
  );

  const eligibleEvals = evaluations
    .filter((e) => e.eligible && e.discountPaise > 0)
    .sort((a, b) => b.discountPaise - a.discountPaise);
  const bestCoupon = eligibleEvals[0] ?? null;

  const requestedCode = normalizeCouponCode(requestedCouponRaw);
  const matched = requestedCode
    ? evaluations.find((e) => e.code === requestedCode && e.eligible)
    : undefined;

  const couponCode = matched ? matched.code : "";
  const discountPaise = matched ? matched.discountPaise : 0;

  // Delivery threshold checked strictly BEFORE coupons.
  const shippingPaise =
    subtotalPaise > 0 && subtotalPaise < FREE_SHIPPING_THRESHOLD_PAISE
      ? STANDARD_SHIPPING_PAISE
      : 0;

  const freeShippingShortfallPaise =
    subtotalPaise > 0 && subtotalPaise < FREE_SHIPPING_THRESHOLD_PAISE
      ? FREE_SHIPPING_THRESHOLD_PAISE - subtotalPaise
      : 0;

  const totalPaise = Math.max(0, subtotalPaise - discountPaise + shippingPaise);

  return {
    mrpPaise,
    subtotalPaise,
    itemSavingsPaise: Math.max(0, mrpPaise - subtotalPaise),
    couponCode,
    discountPaise,
    shippingPaise,
    freeShippingShortfallPaise,
    totalPaise,
    sportsSubtotalPaise,
    computersSubtotalPaise,
    evaluations,
    bestCoupon,
  };
}
