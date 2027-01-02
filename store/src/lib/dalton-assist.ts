import { formatINR } from "./currency";
import { COUPON_RULES, calculateQuote, isSensitiveProduct } from "./pricing";
import { normalizeQueryTokens, normalizeText } from "./search";
import type { CatalogIndexItem } from "@/components/StoreProvider";
import type { Order } from "./types";

export interface AssistProductHit {
  id: string;
  slug: string;
  title: string;
  category: string;
  pricePaise: number;
  image: string;
  imageAlt: string;
}

export interface AssistReply {
  text: string;
  intent: "product_search" | "coupon" | "order_status" | "policy" | "budget" | "compare" | "general";
  products: AssistProductHit[];
  links: { label: string; href: string }[];
  methodNote: string;
}

/**
 * Deterministic catalogue-grounded retrieval engine for DALTON Assist.
 * Uses token overlap / IDF-inspired scoring, structured Indian currency parsing,
 * coupon rules, and local order lookups. Runs 100% locally with zero paid AI APIs.
 * Honestly described as retrieval & rule-based assistance — NOT a trained LLM.
 */
export function answerDaltonAssist(params: {
  message: string;
  products: CatalogIndexItem[];
  cartLines: { productId: string; sku: string; quantity: number }[];
  orders: Order[];
  disabledCoupons: Set<string>;
}): AssistReply {
  const { message, products, cartLines, orders, disabledCoupons } = params;
  const raw = message.trim();
  const lower = raw.toLowerCase();
  const methodNote = "Catalogue-grounded keyword & TF-style retrieval (no paid AI API)";

  if (!raw) {
    return {
      text: "Ask me to find products under a budget, compare items, check your best coupon, review your demo order status, or explain returns.",
      intent: "general",
      products: [],
      links: [
        { label: "Smart Budget Builder", href: "/smart-budget" },
        { label: "Gift Finder", href: "/gift-finder" },
      ],
      methodNote,
    };
  }

  // 1. Policy / returns / shipping intent
  if (/\b(return|refund|exchange|cancel|shipping|delivery fee|policy)\b/.test(lower)) {
    return {
      text:
        "Standard delivery is ₹49 on nonempty orders below ₹499 before coupons, and free from ₹499. Demo orders can be cancelled before shipping, and delivered items support simulated return/exchange/replacement requests inside My Orders.",
      intent: "policy",
      products: [],
      links: [
        { label: "Help & Return Policy", href: "/help#returns" },
        { label: "My Orders", href: "/orders" },
      ],
      methodNote,
    };
  }

  // 2. Order status intent
  if (/\b(order|track|status|where is my)\b/.test(lower)) {
    const latest = orders[0];
    if (!latest) {
      return {
        text: "You have no local demo orders placed yet. Add an item to cart and complete the simulated checkout to track an order here.",
        intent: "order_status",
        products: [],
        links: [{ label: "View Orders", href: "/orders" }],
        methodNote,
      };
    }
    return {
      text: `Your latest demo order is ${latest.orderRef} (${formatINR(latest.totalPaise)}), fulfilment: ${latest.fulfilmentState.replaceAll("_", " ")}, payment: ${latest.paymentState.replaceAll("_", " ")}.`,
      intent: "order_status",
      products: [],
      links: [{ label: `Open ${latest.orderRef}`, href: `/orders/${latest.id}` }],
      methodNote,
    };
  }

  // 3. Coupon recommendation intent
  if (/\b(coupon|discount|offer|code|save the most|promo)\b/.test(lower)) {
    const priced = cartLines
      .map((l) => {
        const p = products.find((x) => x.id === l.productId);
        if (!p) return null;
        return {
          category: p.category,
          pricePaise: p.pricePaise,
          mrpPaise: p.mrpPaise,
          quantity: l.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (priced.length > 0) {
      const q = calculateQuote(priced, undefined, disabledCoupons);
      if (q.bestCoupon) {
        return {
          text: `For your current cart (${formatINR(q.subtotalPaise)} subtotal), ${q.bestCoupon.code} saves the most: ${formatINR(q.bestCoupon.discountPaise)} off.`,
          intent: "coupon",
          products: [],
          links: [
            { label: "Open Cart", href: "/cart" },
            { label: "All Offers", href: "/offers" },
          ],
          methodNote,
        };
      }
      return {
        text: `No coupon is unlocked yet for your ${formatINR(q.subtotalPaise)} cart. ${q.evaluations[0]?.reason ?? ""}`,
        intent: "coupon",
        products: [],
        links: [{ label: "View Coupons", href: "/offers" }],
        methodNote,
      };
    }
    return {
      text: `Available demo coupons: ${COUPON_RULES.map((c) => `${c.code} (${c.description})`).join(" • ")}. Only one coupon applies per order.`,
      intent: "coupon",
      products: [],
      links: [{ label: "Browse Offers", href: "/offers" }],
      methodNote,
    };
  }

  // 4. Multi-product setup / budget kit / gift intent
  if (/\b(setup|kit|bundle|combo|gift|outfit)\b/.test(lower)) {
    const isOutfit = /\b(outfit|look|trouser|wear)\b/.test(lower);
    const isGift = /\bgift|birthday\b/.test(lower);
    return {
      text: isOutfit
        ? "Try our Smart Outfit Builder to pair tops, bottoms, footwear, and accessories within your budget."
        : isGift
          ? "Try Gift Finder to filter by recipient, age group, occasion, interests, and budget."
          : "Try Smart Budget Builder to generate optimised multi-product combinations under your exact rupee budget with lock & swap controls.",
      intent: "budget",
      products: [],
      links: [
        { label: "Smart Budget Builder", href: "/smart-budget" },
        { label: "Complete Your Look", href: "/complete-your-look" },
        { label: "Gift Finder", href: "/gift-finder" },
      ],
      methodNote,
    };
  }

  // 5. Compare intent
  if (/\bcompare\b/.test(lower)) {
    return {
      text: "You can compare up to 3 items within the same department side by side, including a Differences Only toggle.",
      intent: "compare",
      products: [],
      links: [{ label: "Open Compare Page", href: "/compare" }],
      methodNote,
    };
  }

  // 6. Product retrieval using normalized query + Indian price parsing
  const parsed = normalizeQueryTokens(raw);
  const stopWords = new Set([
    "find", "a", "an", "the", "for", "show", "me", "suggest", "recommend",
    "matching", "good", "best", "with", "under", "below", "between", "and", "to",
    "programming", "python", "please", "want", "need", "can", "you", "i",
  ]);
  const queryTokens = parsed.tokens.filter((t) => t.length > 1 && !stopWords.has(t));

  const matches = products
    .filter((p) => !isSensitiveProduct(p) && p.variants.some((v) => v.stock > 0))
    .filter((p) => {
      if (parsed.extractedMaxPricePaise !== null && p.pricePaise > parsed.extractedMaxPricePaise) {
        return false;
      }
      if (parsed.extractedMinPricePaise !== null && p.pricePaise < parsed.extractedMinPricePaise) {
        return false;
      }
      return true;
    })
    .map((p) => {
      const hay = normalizeText(`${p.id} ${p.title} ${p.brand} ${p.category} ${p.subcategory} ${p.audience}`);
      let score = 0;
      for (const t of queryTokens) {
        if (hay.includes(t)) {
          score += p.title.toLowerCase().includes(t) ? 5 : 3;
        }
      }
      return { p, score };
    })
    .filter((x) => (queryTokens.length > 0 ? x.score > 0 : true))
    .sort((a, b) => b.score - a.score || a.p.pricePaise - b.p.pricePaise)
    .slice(0, 4)
    .map(({ p }): AssistProductHit => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      pricePaise: p.pricePaise,
      image: p.image,
      imageAlt: p.imageAlt,
    }));

  if (matches.length === 0) {
    return {
      text: "I could not find exact in-stock matches for that request in the 1,050-product catalogue. Try broadening your price limit or search terms.",
      intent: "product_search",
      products: [],
      links: [{ label: "Search All Products", href: `/search?q=${encodeURIComponent(raw)}` }],
      methodNote,
    };
  }

  const priceNote = parsed.extractedMaxPricePaise
    ? ` under ${formatINR(parsed.extractedMaxPricePaise)}`
    : "";

  return {
    text: `Here are ${matches.length} matching in-stock catalogue finds${priceNote}:`,
    intent: "product_search",
    products: matches,
    links: [{ label: "View full search results", href: `/search?q=${encodeURIComponent(raw)}` }],
    methodNote,
  };
}
