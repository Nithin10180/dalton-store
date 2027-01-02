import { discountPercent } from "./currency";
import { isSensitiveProduct } from "./pricing";
import type { Department, Product } from "./types";

export interface SearchFilters {
  query?: string;
  department?: string; // department key or slug
  subcategory?: string;
  audience?: string; // Men | Women | Kids | Unisex | Family
  brand?: string;
  collection?: string;
  size?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
  minDiscount?: number;
  inStockOnly?: boolean;
  sort?: "relevance" | "featured" | "price_asc" | "price_desc" | "discount";
}

export interface SearchSuggestion {
  label: string;
  kind: "product" | "query" | "category" | "brand";
  href: string;
  subtitle?: string;
  pricePaise?: number;
  image?: string;
}

export interface SearchResult {
  items: Product[];
  total: number;
  extractedMaxPricePaise: number | null;
  extractedMinPricePaise?: number | null;
  extractedSize?: string | null;
  correctedQuery: string | null;
  relaxationSuggestions: { label: string; removeFilter: string }[];
  relatedAlternatives: string[];
}

/** Parses Indian rupee shorthand amounts such as "₹50,000", "50k", "1.5 lakh", "2000". */
export function parseIndianAmountRupees(raw: string): number | null {
  const clean = raw.toLowerCase().replace(/[₹,\s]/g, "").trim();
  const lakhMatch = clean.match(/^(\d+(?:\.\d+)?)l(?:akh|akhs|ac)?$/);
  if (lakhMatch?.[1]) {
    const val = Number(lakhMatch[1]) * 100000;
    return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
  }
  const kMatch = clean.match(/^(\d+(?:\.\d+)?)k$/);
  if (kMatch?.[1]) {
    const val = Number(kMatch[1]) * 1000;
    return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
  }
  if (/^\d+(?:\.\d+)?$/.test(clean)) {
    const val = Number(clean);
    return Number.isFinite(val) && val > 0 && val <= 1000000 ? Math.round(val) : null;
  }
  return null;
}

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeQueryTokens(rawQuery: string): {
  cleaned: string;
  tokens: string[];
  extractedMinPricePaise: number | null;
  extractedMaxPricePaise: number | null;
  extractedSize: string | null;
  correctedFrom: string | null;
  strictSubcategory: string | null;
} {
  // Preserve commas inside Indian rupee numbers (e.g., "₹50,000" -> "50000") BEFORE stripping punctuation!
  let pre = rawQuery
    .toLowerCase()
    .replace(/₹\s*/g, "")
    .replace(/(\d),(\d)/g, "$1$2")
    .replace(/(\d),(\d)/g, "$1$2")
    .replace(/\brs\.?\s*/g, "")
    .replace(/\binr\s*/g, "");

  let extractedMinPricePaise: number | null = null;
  let extractedMaxPricePaise: number | null = null;
  let extractedSize: string | null = null;

  // Range: "between 1000 and 2000" / "between 1k and 2k"
  const betweenMatch = pre.match(
    /\bbetween\s+(\d+(?:\.\d+)?\s*(?:lakhs?|lakh|lac|k)?)\s+(?:and|to|-)\s+(\d+(?:\.\d+)?\s*(?:lakhs?|lakh|lac|k)?)\b/
  );
  if (betweenMatch?.[1] && betweenMatch[2]) {
    const lo = parseIndianAmountRupees(betweenMatch[1]);
    const hi = parseIndianAmountRupees(betweenMatch[2]);
    if (lo && hi && lo <= hi) {
      extractedMinPricePaise = lo * 100;
      extractedMaxPricePaise = hi * 100;
      pre = pre.replace(betweenMatch[0], " ");
    }
  }

  // Upper bound: "under 50k", "below 2k", "under 1 lakh", "under 50000", "upto 999"
  if (extractedMaxPricePaise === null) {
    const budgetMatch = pre.match(
      /\b(?:under|below|upto|up to|max|less than)\s+(\d+(?:\.\d+)?\s*(?:lakhs?|lakh|lac|k)?)\b/
    );
    if (budgetMatch?.[1]) {
      const rupees = parseIndianAmountRupees(budgetMatch[1]);
      if (rupees && rupees >= 50 && rupees <= 1000000) {
        extractedMaxPricePaise = rupees * 100;
        pre = pre.replace(budgetMatch[0], " ");
      }
    }
  }

  // Lower bound: "above 2000", "over 1k"
  if (extractedMinPricePaise === null) {
    const minMatch = pre.match(
      /\b(?:above|over|min|more than)\s+(\d+(?:\.\d+)?\s*(?:lakhs?|lakh|lac|k)?)\b/
    );
    if (minMatch?.[1]) {
      const rupees = parseIndianAmountRupees(minMatch[1]);
      if (rupees && rupees >= 50 && rupees <= 1000000) {
        extractedMinPricePaise = rupees * 100;
        pre = pre.replace(minMatch[0], " ");
      }
    }
  }

  // Inline size extraction: "size XL", "size 6", "size UK 8"
  const sizeMatch = pre.match(/\bsize\s+(?:uk\s*)?(xxxl|xxl|xl|xs|s|m|l|\d{1,2})\b/i);
  if (sizeMatch?.[1]) {
    const token = sizeMatch[1].toUpperCase();
    extractedSize = /^\d+$/.test(token) ? `UK ${token}` : token;
    pre = pre.replace(sizeMatch[0], " ");
  }

  let q = normalizeText(pre);

  let correctedFrom: string | null = null;
  const applyCorrection = (pattern: RegExp, replacement: string) => {
    if (pattern.test(q)) {
      correctedFrom = rawQuery.trim();
      q = q.replace(pattern, replacement);
    }
  };

  // Explicit alias & typo normalization from Master spec
  q = q.replace(/\bt\s+shirts?\b|\btees?\b|\btshirts?\b/g, "tshirt");
  applyCorrection(/\bcrocks\b/g, "crocs");
  applyCorrection(/\bhedphones?\b|\bheadfones?\b/g, "headphones");
  applyCorrection(/\bkeybord\b|\bkeybaord\b/g, "keyboard");
  applyCorrection(/\btourser\b|\btousers\b/g, "trousers");
  q = q.replace(/\b(?:trackpants?|joggers?|tracks)\b/g, "track pants");
  q = q.replace(/\b(?:pant|pants|trouser)\b/g, (match, offset, full) => {
    const s = String(full);
    if (s.includes("track") || s.includes("yoga")) return match;
    return "trousers";
  });
  q = q.replace(/\b(?:earphones?|ear buds)\b/g, "earbuds");
  q = q.replace(/\bmobile\b|\bcellphone\b/g, "smartphone");
  q = q.replace(/\bmice\b/g, "mouse");

  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  let strictSubcategory: string | null = null;
  if (tokens.length === 1 && (tokens[0] === "shirt" || tokens[0] === "shirts")) {
    strictSubcategory = "Shirts";
  } else if (tokens.length === 1 && tokens[0] === "tshirt") {
    strictSubcategory = "T-shirts";
  } else if (tokens.length === 1 && tokens[0] === "trousers") {
    strictSubcategory = "Trousers";
  } else if (tokens.join(" ") === "track pants") {
    strictSubcategory = "Track pants";
  } else if (tokens.length === 1 && tokens[0] === "clogs") {
    strictSubcategory = "Clogs";
  }

  return {
    cleaned: q,
    tokens,
    extractedMinPricePaise,
    extractedMaxPricePaise,
    extractedSize,
    correctedFrom: correctedFrom && correctedFrom !== rawQuery ? correctedFrom : null,
    strictSubcategory,
  };
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[] = Array.from({ length: cols }, (_, j) => j);
  for (let i = 1; i < rows; i++) {
    let prev = dp[0] ?? 0;
    dp[0] = i;
    for (let j = 1; j < cols; j++) {
      const temp = dp[j] ?? 0;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(
        (dp[j] ?? 0) + 1,
        (dp[j - 1] ?? 0) + 1,
        prev + cost
      );
      prev = temp;
    }
  }
  return dp[cols - 1] ?? 3;
}

const AUDIENCE_TOKENS = new Set(["men", "women", "kids", "unisex", "family"]);

function matchesAudience(productAudience: string, wanted: string): boolean {
  const pa = productAudience.toLowerCase();
  const wa = wanted.toLowerCase();
  if (pa === wa) return true;
  if (pa === "unisex" && (wa === "men" || wa === "women")) return true;
  return false;
}

function buildSearchHaystack(p: Product, deptDisplay: string): {
  full: string;
  words: string[];
  titleNorm: string;
  subNorm: string;
  brandNorm: string;
  idNorm: string;
} {
  const subExtra = p.subcategory === "T-shirts" ? "tshirt tee t shirt" : "";
  const idNorm = normalizeText(p.id);
  const titleNorm = normalizeText(p.title);
  const subNorm = normalizeText(p.subcategory);
  const brandNorm = normalizeText(p.brand);
  const full = normalizeText(
    [
      p.id,
      p.title,
      p.brand,
      p.category,
      deptDisplay,
      p.subcategory,
      subExtra,
      p.productType,
      p.collection ?? "",
      p.character ?? "",
      p.audience,
      p.keywords,
      ...p.variants.map((v) => v.sku),
      ...p.specs,
    ].join(" ")
  );
  const words = [...new Set(full.split(" ").filter(Boolean))];
  return { full, words, titleNorm, subNorm, brandNorm, idNorm };
}

export function searchProducts(
  products: Product[],
  departments: Department[],
  filters: SearchFilters,
  featuredOrderMap?: Map<string, number>
): SearchResult {
  const deptByKey = new Map(departments.map((d) => [d.key, d]));
  const deptBySlug = new Map(departments.map((d) => [d.slug, d]));

  const deptKeyFilter = filters.department
    ? (deptByKey.get(filters.department)?.key ??
        deptBySlug.get(filters.department)?.key ??
        filters.department)
    : undefined;

  const {
    cleaned,
    tokens,
    extractedMinPricePaise,
    extractedMaxPricePaise,
    extractedSize,
    correctedFrom,
    strictSubcategory,
  } = normalizeQueryTokens(filters.query ?? "");

  const effectiveMinPrice =
    filters.minPricePaise !== undefined
      ? filters.minPricePaise
      : extractedMinPricePaise ?? undefined;
  const effectiveMaxPrice =
    filters.maxPricePaise !== undefined
      ? filters.maxPricePaise
      : extractedMaxPricePaise ?? undefined;
  const effectiveSize = filters.size || extractedSize || undefined;

  const scored: { product: Product; score: number }[] = [];
  let fuzzyUsed = false;

  const hasCrocsExact =
    tokens.includes("crocs") && !tokens.includes("clogs");
  const isProductIdQuery = /^dlt \d{3,}$/.test(cleaned) || /^dlt\d{3,}$/.test(cleaned);

  for (const p of products) {
    if (deptKeyFilter && p.category !== deptKeyFilter) continue;
    if (filters.subcategory && p.subcategory !== filters.subcategory) continue;
    if (
      filters.audience &&
      !matchesAudience(p.audience, filters.audience)
    ) {
      continue;
    }
    if (
      filters.brand &&
      p.brand.toLowerCase() !== filters.brand.toLowerCase()
    ) {
      continue;
    }
    if (
      filters.collection &&
      (p.collection ?? "").toLowerCase() !== filters.collection.toLowerCase()
    ) {
      continue;
    }
    if (
      effectiveSize &&
      !p.variants.some((v) => {
        const vl = v.label.toLowerCase();
        const el = effectiveSize.toLowerCase();
        return vl === el || vl === el.replace(/^uk\s+/, "") || `uk ${vl}` === el;
      })
    ) {
      continue;
    }
    if (
      effectiveMinPrice !== undefined &&
      p.pricePaise < effectiveMinPrice
    ) {
      continue;
    }
    if (
      effectiveMaxPrice !== undefined &&
      p.pricePaise > effectiveMaxPrice
    ) {
      continue;
    }
    if (
      filters.minDiscount !== undefined &&
      discountPercent(p.mrpPaise, p.pricePaise) < filters.minDiscount
    ) {
      continue;
    }
    if (
      filters.inStockOnly &&
      !p.variants.some((v) => v.stock > 0)
    ) {
      continue;
    }

    if (tokens.length === 0) {
      scored.push({ product: p, score: 0 });
      continue;
    }

    const deptDisplay = deptByKey.get(p.category)?.display ?? p.category;
    const hay = buildSearchHaystack(p, deptDisplay);

    // Exact product ID match ranks highest; never allow partial ID match like DLT-101 -> DLT-1010
    if (isProductIdQuery) {
      const compactCleaned = cleaned.replace(/\s+/g, "");
      const compactId = hay.idNorm.replace(/\s+/g, "");
      if (compactId === compactCleaned) {
        scored.push({ product: p, score: 1000 });
      }
      continue;
    }

    if (hay.idNorm === cleaned || p.variants.some((v) => normalizeText(v.sku) === cleaned)) {
      scored.push({ product: p, score: 1000 });
      continue;
    }

    // Exact "shirt" / "shirts" must exclude T-shirts!
    if (strictSubcategory && p.subcategory !== strictSubcategory) {
      continue;
    }

    // "crocs" query: prefer Crocs brand first (still include other clogs ONLY if user asks clogs)
    if (hasCrocsExact && p.brand.toLowerCase() !== "crocs" && p.subcategory !== "Clogs") {
      continue;
    }

    let score = 0;
    let allMatched = true;

    for (const token of tokens) {
      // Whole-word audience token guard so "men" NEVER matches "women"
      if (AUDIENCE_TOKENS.has(token)) {
        if (!matchesAudience(p.audience, token)) {
          allMatched = false;
          break;
        }
        score += 30;
        continue;
      }

      if (token === "shirt" || token === "shirts") {
        if (p.subcategory !== "Shirts" && !/\bshirts?\b/.test(hay.titleNorm.replace(/t shirts?/g, ""))) {
          allMatched = false;
          break;
        }
        if (p.subcategory === "T-shirts") {
          allMatched = false;
          break;
        }
        score += p.subcategory === "Shirts" ? 80 : 40;
        continue;
      }

      if (token === "tshirt") {
        if (p.subcategory === "T-shirts" || hay.full.includes("tshirt")) {
          score += p.subcategory === "T-shirts" ? 85 : 35;
          continue;
        }
        allMatched = false;
        break;
      }

      if (token === "crocs") {
        if (p.brand.toLowerCase() === "crocs") {
          score += 120;
          continue;
        }
        if (p.subcategory === "Clogs") {
          score += 40;
          continue;
        }
        allMatched = false;
        break;
      }

      // Check exact / prefix / substring / singular-plural
      const singular = token.length > 3 && token.endsWith("s") ? token.slice(0, -1) : token;
      if (hay.idNorm === token || hay.brandNorm === token) {
        score += 120;
      } else if (hay.subNorm === token || hay.subNorm === singular) {
        score += 95;
      } else if (hay.titleNorm.includes(token)) {
        score += hay.titleNorm.startsWith(token) ? 75 : 55;
      } else if (
        hay.words.some((w) => w === token || w === singular)
      ) {
        score += 45;
      } else if (
        hay.words.some((w) => w.startsWith(token) || (singular.length >= 3 && w.startsWith(singular)))
      ) {
        score += 32;
      } else if (hay.full.includes(token) || (singular.length >= 4 && hay.full.includes(singular))) {
        score += 18;
      } else if (token.length >= 4) {
        const maxDist = token.length >= 6 ? 2 : 1;
        const fuzzyHit = hay.words.some(
          (w) => w.length >= 4 && levenshtein(token, w) <= maxDist
        );
        if (fuzzyHit) {
          score += 8;
          fuzzyUsed = true;
        } else {
          allMatched = false;
          break;
        }
      } else {
        allMatched = false;
        break;
      }
    }

    if (!allMatched) continue;

    if (cleaned && hay.titleNorm.includes(cleaned)) score += 60;
    if (p.brand.toLowerCase() === "crocs" && hasCrocsExact) score += 80;
    scored.push({ product: p, score });
  }

  const sortMode = filters.sort ?? (tokens.length > 0 ? "relevance" : "featured");
  scored.sort((a, b) => {
    if (sortMode === "price_asc") return a.product.pricePaise - b.product.pricePaise;
    if (sortMode === "price_desc") return b.product.pricePaise - a.product.pricePaise;
    if (sortMode === "discount") {
      return (
        discountPercent(b.product.mrpPaise, b.product.pricePaise) -
        discountPercent(a.product.mrpPaise, a.product.pricePaise)
      );
    }
    if (sortMode === "relevance" && tokens.length > 0 && b.score !== a.score) {
      return b.score - a.score;
    }
    const fa = featuredOrderMap?.get(a.product.id) ?? 99999;
    const fb = featuredOrderMap?.get(b.product.id) ?? 99999;
    return fa - fb;
  });

  const relaxationSuggestions: { label: string; removeFilter: string }[] = [];
  if (scored.length === 0) {
    if (filters.audience) relaxationSuggestions.push({ label: `Remove "${filters.audience}"`, removeFilter: "audience" });
    if (filters.brand) relaxationSuggestions.push({ label: `Remove brand "${filters.brand}"`, removeFilter: "brand" });
    if (filters.subcategory) relaxationSuggestions.push({ label: `All subcategories`, removeFilter: "subcategory" });
    if (filters.department) relaxationSuggestions.push({ label: `Search all 21 departments`, removeFilter: "department" });
    if (filters.size) relaxationSuggestions.push({ label: `Remove size "${filters.size}"`, removeFilter: "size" });
    if (filters.maxPricePaise !== undefined || extractedMaxPricePaise !== null) {
      relaxationSuggestions.push({ label: "Remove price cap", removeFilter: "maxPrice" });
    }
    if (filters.minDiscount !== undefined) {
      relaxationSuggestions.push({ label: "Remove discount filter", removeFilter: "minDiscount" });
    }
  }

  const relatedAlternatives: string[] = [];
  if (scored.length === 0) {
    if (/marvel|spider|avengers/i.test(filters.query ?? "")) {
      relatedAlternatives.push("Show available Marvel items");
    }
    relatedAlternatives.push("t-shirts", "headphones", "running shoes", "keyboards");
  }

  return {
    items: scored.map((x) => x.product),
    total: scored.length,
    extractedMaxPricePaise,
    correctedQuery:
      correctedFrom || (fuzzyUsed && tokens.length > 0 ? cleaned : null),
    relaxationSuggestions,
    relatedAlternatives,
  };
}

export function getSearchSuggestions(
  products: Product[],
  departments: Department[],
  rawQuery: string,
  limit = 8
): SearchSuggestion[] {
  const q = rawQuery.trim();
  if (!q) {
    // Public home suggestions NEVER push sensitive products.
    return [
      { label: "T-shirts", kind: "query", href: "/search?q=t-shirt" },
      { label: "Wireless Headphones", kind: "query", href: "/search?q=headphones" },
      { label: "Running Shoes", kind: "query", href: "/search?q=running+shoes" },
      { label: "Laptops under ₹50,000", kind: "query", href: "/search?q=laptop+under+50000" },
      { label: "Keyboards", kind: "query", href: "/search?q=keyboard" },
      { label: "Cricket", kind: "query", href: "/search?q=cricket" },
    ];
  }

  const suggestions: SearchSuggestion[] = [];
  const norm = normalizeText(q);

  // Matching departments
  for (const d of departments) {
    if (
      normalizeText(d.display).includes(norm) ||
      normalizeText(d.key).includes(norm)
    ) {
      suggestions.push({
        label: d.display,
        kind: "category",
        subtitle: "Department",
        href: `/category/${d.slug}`,
      });
    }
  }

  const results = searchProducts(products, departments, { query: q }).items;
  const userAskedSensitive = /\b(condom|period|menstrual|bra|brief|boxer|trunk|innerwear|camisole|chemise|nightwear)\b/i.test(q);
  for (const p of results) {
    if (!userAskedSensitive && isSensitiveProduct(p)) continue;
    suggestions.push({
      label: p.title,
      kind: "product",
      subtitle: `${p.id} · ${p.brand}`,
      pricePaise: p.pricePaise,
      image: p.image,
      href: `/product/${p.slug}`,
    });
    if (suggestions.length >= limit) break;
  }

  return suggestions.slice(0, limit);
}

export function getRelatedProducts(
  target: Product,
  allProducts: Product[],
  limit = 6
): { product: Product; reason: string }[] {
  const candidates = allProducts
    .filter((p) => p.id !== target.id)
    .filter((p) => {
      // Keep sensitive product cross-sells strictly inside same department
      if (isSensitiveProduct(p) && p.category !== target.category) return false;
      return true;
    });

  const scored = candidates.map((p) => {
    let score = 0;
    let reason = "Related pick";
    if (p.category === target.category && p.subcategory === target.subcategory) {
      score += 50;
      reason = `Similar ${target.subcategory.toLowerCase()}`;
    } else if (p.category === target.category) {
      score += 30;
      reason = `More in ${target.category}`;
    } else if (p.audience === target.audience && p.audience !== "General") {
      score += 8;
      reason = `Matches ${target.audience} shoppers`;
    }
    if (p.brand === target.brand && p.category === target.category) {
      score += 12;
      reason = `Same brand · ${p.brand}`;
    }
    const priceGap = Math.abs(p.pricePaise - target.pricePaise);
    if (priceGap <= Math.max(30000, target.pricePaise * 0.3)) {
      score += 10;
    }
    return { product: p, score, reason };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ product, reason }) => ({
    product,
    reason,
  }));
}
