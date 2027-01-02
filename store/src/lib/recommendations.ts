import { isSensitiveProduct } from "./pricing";
import type { CatalogIndexItem } from "@/components/StoreProvider";

export interface ExplainedRecommendation {
  product: CatalogIndexItem;
  reason: string;
}

/**
 * Transparent content-based & complementary recommendation engine.
 * - Uses genuine local shopper history (recently viewed, wishlist, cart).
 * - Excludes sensitive items from unrelated recommendations.
 * - Provides clear human-readable reasons ("Because you viewed…").
 */
export function buildPersonalizedRecommendations(params: {
  products: CatalogIndexItem[];
  recentlyViewedIds: string[];
  savedIds: string[];
  cartProductIds: string[];
  limit?: number;
}): ExplainedRecommendation[] {
  const { products, recentlyViewedIds, savedIds, cartProductIds, limit = 8 } = params;
  const byId = new Map(products.map((p) => [p.id, p]));
  const excluded = new Set([...recentlyViewedIds.slice(0, 3), ...cartProductIds]);

  const seedIds = [...new Set([...cartProductIds, ...savedIds, ...recentlyViewedIds])].slice(0, 6);
  const seedProducts = seedIds
    .map((id) => byId.get(id))
    .filter((p): p is CatalogIndexItem => Boolean(p && !isSensitiveProduct(p)));

  // Cold-start fallback when no history exists
  if (seedProducts.length === 0) {
    const picked: ExplainedRecommendation[] = [];
    const seenDepts = new Set<string>();
    for (const p of products) {
      if (isSensitiveProduct(p) || !p.variants.some((v) => v.stock > 0)) continue;
      if (seenDepts.has(p.category)) continue;
      seenDepts.add(p.category);
      picked.push({
        product: p,
        reason: `Popular starter pick in ${p.category}`,
      });
      if (picked.length >= limit) break;
    }
    return picked;
  }

  const deptWeights = new Map<string, { weight: number; reason: string }>();
  let priceSum = 0;
  for (const s of seedProducts) {
    priceSum += s.pricePaise;
    const isCart = cartProductIds.includes(s.id);
    const isSaved = savedIds.includes(s.id);
    const w = isCart ? 5 : isSaved ? 4 : 3;
    const reason = isCart
      ? `Works well with items in your bag (${s.category})`
      : isSaved
        ? `Similar to items in your wishlist (${s.category})`
        : `Because you viewed ${s.category}`;
    const prev = deptWeights.get(s.category);
    if (!prev || w > prev.weight) deptWeights.set(s.category, { weight: w, reason });
  }
  const avgBudget = priceSum / seedProducts.length;

  const scored: { product: CatalogIndexItem; score: number; reason: string }[] = [];
  for (const p of products) {
    if (excluded.has(p.id) || isSensitiveProduct(p) || !p.variants.some((v) => v.stock > 0)) {
      continue;
    }
    const dw = deptWeights.get(p.category);
    if (!dw) continue;
    const budgetDist = Math.abs(p.pricePaise - avgBudget) / Math.max(avgBudget, 10000);
    const budgetBonus = budgetDist <= 0.5 ? 2 : 0;
    const discountBonus = p.mrpPaise > p.pricePaise ? 1 : 0;
    const reason = budgetBonus >= 2 ? `${dw.reason} · Matches your budget` : dw.reason;
    scored.push({ product: p, score: dw.weight + budgetBonus + discountBonus, reason });
  }

  scored.sort((a, b) => b.score - a.score || a.product.pricePaise - b.product.pricePaise);
  return scored.slice(0, limit).map(({ product, reason }) => ({ product, reason }));
}
