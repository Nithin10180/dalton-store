import { calculateQuote, isSensitiveProduct } from "./pricing";
import type { CatalogIndexItem } from "@/components/StoreProvider";

export interface BudgetPreset {
  id: string;
  label: string;
  defaultBudgetPaise: number;
  slots: {
    label: string;
    keywords: string[];
    departments?: string[];
    required: boolean;
  }[];
}

export const BUDGET_PRESETS: BudgetPreset[] = [
  {
    id: "desk-setup",
    label: "Computer desk setup",
    defaultBudgetPaise: 250000,
    slots: [
      { label: "Keyboard", keywords: ["keyboard"], departments: ["Computers", "Electronics", "Accessories"] , required: true },
      { label: "Mouse", keywords: ["mouse"], departments: ["Computers", "Electronics"], required: true },
      { label: "Desk lamp or stand", keywords: ["lamp", "stand", "desk mat", "mouse pad", "holder"], departments: ["Home", "Computers", "Electronics", "Accessories", "Tools"], required: false },
      { label: "Notebook or organiser", keywords: ["notebook", "desk", "holder", "organiser"], required: false },
    ],
  },
  {
    id: "college",
    label: "College essentials",
    defaultBudgetPaise: 300000,
    slots: [
      { label: "Backpack / Bag", keywords: ["bag", "backpack", "tote"], required: true },
      { label: "T-shirt", keywords: ["t-shirt", "tee"], departments: ["Fashion"], required: true },
      { label: "Bottle", keywords: ["bottle", "flask"], required: false },
      { label: "Stationery", keywords: ["notebook", "pen", "planner"], required: false },
    ],
  },
  {
    id: "gaming",
    label: "Gaming accessories",
    defaultBudgetPaise: 500000,
    slots: [
      { label: "Controller / Gamepad", keywords: ["gamepad", "controller", "gaming"], required: true },
      { label: "Headphones / Earbuds", keywords: ["headphone", "earbud", "headset"], required: true },
      { label: "Mouse / Pad", keywords: ["mouse", "pad"], required: false },
    ],
  },
  {
    id: "mens-outfit",
    label: "Complete men's outfit",
    defaultBudgetPaise: 200000,
    slots: [
      { label: "Topwear", keywords: ["shirt", "t-shirt", "polo"], departments: ["Fashion"], required: true },
      { label: "Bottomwear", keywords: ["jeans", "trousers", "track"], departments: ["Fashion"], required: true },
      { label: "Footwear", keywords: ["shoe", "sneaker", "clog", "sandal"], departments: ["Footwear"], required: false },
    ],
  },
  {
    id: "womens-outfit",
    label: "Women's outfit",
    defaultBudgetPaise: 300000,
    slots: [
      { label: "Top / Kurta / Dress", keywords: ["dress", "kurta", "top", "t-shirt", "shirt"], departments: ["Fashion"], required: true },
      { label: "Bottomwear", keywords: ["jeans", "trousers", "skirt", "legging"], departments: ["Fashion"], required: false },
      { label: "Footwear", keywords: ["shoe", "sandal", "heel", "flat", "clog"], departments: ["Footwear"], required: true },
      { label: "Accessory", keywords: ["bag", "watch", "scarf", "jewel", "sunglass"], required: false },
    ],
  },
  {
    id: "birthday-gift",
    label: "Birthday gift bundle",
    defaultBudgetPaise: 150000,
    slots: [
      { label: "Main gift", keywords: ["mug", "lamp", "earbud", "watch", "perfume", "frame", "speaker"], required: true },
      { label: "Companion pick", keywords: ["notebook", "candle", "chocolate", "bottle", "wallet", "keychain"], required: false },
    ],
  },
  {
    id: "cricket",
    label: "Cricket kit",
    defaultBudgetPaise: 400000,
    slots: [
      { label: "Bat", keywords: ["bat", "cricket"], departments: ["Sports"], required: true },
      { label: "Ball / Gear", keywords: ["ball", "glove", "pad", "guard", "grip"], departments: ["Sports"], required: false },
      { label: "Bottle / Towel", keywords: ["bottle", "towel", "bag"], required: false },
    ],
  },
  {
    id: "home-workout",
    label: "Home workout setup",
    defaultBudgetPaise: 250000,
    slots: [
      { label: "Mat", keywords: ["mat", "yoga"], departments: ["Sports"], required: true },
      { label: "Resistance / Rope", keywords: ["band", "rope", "dumbbell", "roller", "gripper"], departments: ["Sports"], required: true },
      { label: "Bottle", keywords: ["bottle", "shaker"], required: false },
    ],
  },
];

export interface BudgetComboItem {
  slotLabel: string;
  product: CatalogIndexItem;
  sku: string;
  pricePaise: number;
  locked?: boolean;
}

export interface BudgetCombo {
  id: "best" | "cheapest" | "alternative";
  title: string;
  items: BudgetComboItem[];
  mrpPaise: number;
  subtotalPaise: number;
  discountPaise: number;
  couponCode: string;
  shippingPaise: number;
  totalPaise: number;
  remainingPaise: number;
}

function scoreCandidate(
  product: CatalogIndexItem,
  slot: BudgetPreset["slots"][number],
  preferredText: string
): number {
  const hay = `${product.title} ${product.subcategory} ${product.brand} ${product.category}`.toLowerCase();
  let score = 0;
  for (const kw of slot.keywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}`, "i").test(hay) && !(kw === "pad" && /\bpadded\b/i.test(hay))) {
      score += 10;
    }
  }
  if (slot.departments?.some((d) => product.category.toLowerCase().includes(d.toLowerCase()))) {
    score += 6;
  }
  if (preferredText && hay.includes(preferredText.toLowerCase())) {
    score += 8;
  }
  return score;
}

function finalizeCombo(
  id: BudgetCombo["id"],
  title: string,
  items: BudgetComboItem[],
  budgetPaise: number,
  disabledCoupons: Set<string>
): BudgetCombo {
  const quote = calculateQuote(
    items.map((it) => ({
      category: it.product.category,
      pricePaise: it.pricePaise,
      mrpPaise: Math.max(it.product.mrpPaise, it.pricePaise),
      quantity: 1,
    })),
    undefined,
    disabledCoupons
  );
  const finalDiscount = quote.bestCoupon?.discountPaise ?? 0;
  const finalCode = quote.bestCoupon?.code ?? "";
  const totalPaise = quote.subtotalPaise - finalDiscount + quote.shippingPaise;
  return {
    id,
    title,
    items,
    mrpPaise: quote.mrpPaise,
    subtotalPaise: quote.subtotalPaise,
    discountPaise: finalDiscount,
    couponCode: finalCode,
    shippingPaise: quote.shippingPaise,
    totalPaise,
    remainingPaise: budgetPaise - totalPaise,
  };
}

export function generateBudgetCombinations(params: {
  products: CatalogIndexItem[];
  preset: BudgetPreset;
  budgetPaise: number;
  preferredText?: string;
  lockedBySlot?: Record<string, { productId: string; sku: string }>;
  disabledCoupons?: Set<string>;
  getPrice?: (p: CatalogIndexItem) => number;
}): { combos: BudgetCombo[]; candidatePools: Record<string, CatalogIndexItem[]> } {
  const {
    products,
    preset,
    budgetPaise,
    preferredText = "",
    lockedBySlot = {},
    disabledCoupons = new Set(),
    getPrice = (p) => p.pricePaise,
  } = params;

  const candidatePools: Record<string, CatalogIndexItem[]> = {};
  for (const slot of preset.slots) {
    const scored = products
      .filter((p) => !isSensitiveProduct(p) && p.variants.some((v) => v.stock > 0))
      .map((p) => ({ p, s: scoreCandidate(p, slot, preferredText) }))
      .filter((x) => x.s >= 10)
      .sort((a, b) => b.s - a.s || getPrice(a.p) - getPrice(b.p))
      .slice(0, 18)
      .map((x) => x.p);
    candidatePools[slot.label] = scored;
  }

  const pick = (mode: "best" | "cheapest" | "alternative"): BudgetCombo | null => {
    const chosen: BudgetComboItem[] = [];
    const usedIds = new Set<string>();
    let runningPaise = 0;

    for (const slot of preset.slots) {
      const locked = lockedBySlot[slot.label];
      if (locked) {
        const p = products.find((x) => x.id === locked.productId);
        if (p) {
          const price = getPrice(p);
          chosen.push({ slotLabel: slot.label, product: p, sku: locked.sku, pricePaise: price, locked: true });
          usedIds.add(p.id);
          runningPaise += price;
          continue;
        }
      }
      const pool = (candidatePools[slot.label] ?? []).filter((p) => !usedIds.has(p.id));
      if (pool.length === 0) continue;

      const sorted =
        mode === "cheapest"
          ? [...pool].sort((a, b) => getPrice(a) - getPrice(b))
          : mode === "alternative"
            ? pool.slice(1).concat(pool.slice(0, 1))
            : [...pool].sort((a, b) => {
                const discA = Math.max(0, a.mrpPaise - getPrice(a));
                const discB = Math.max(0, b.mrpPaise - getPrice(b));
                return discB - discA;
              });

      const budgetLeft = Math.max(0, budgetPaise - runningPaise);
      const fit = sorted.find((p) => getPrice(p) <= budgetLeft);
      if (!fit) continue;
      const inStockSku = fit.variants.find((v) => v.stock > 0)?.sku ?? fit.variants[0]?.sku;
      if (!inStockSku) continue;
      const price = getPrice(fit);
      chosen.push({ slotLabel: slot.label, product: fit, sku: inStockSku, pricePaise: price });
      usedIds.add(fit.id);
      runningPaise += price;
    }

    if (chosen.length === 0) return null;
    const label =
      mode === "best"
        ? "Best value combo"
        : mode === "cheapest"
          ? "Cheapest valid combo"
          : "Alternative mix";
    return finalizeCombo(mode, label, chosen, budgetPaise, disabledCoupons);
  };

  const rawCombos = [pick("best"), pick("cheapest"), pick("alternative")].filter(
    (c): c is BudgetCombo => Boolean(c && c.totalPaise <= budgetPaise)
  );

  // Deduplicate identical combos cleanly
  const seen = new Set<string>();
  const combos = rawCombos.filter((c) => {
    const key = c.items.map((i) => i.product.id).sort().join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { combos, candidatePools };
}
