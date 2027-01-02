"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Layers,
  Scale,
  SlidersHorizontal,
  TicketPercent,
  Trash2,
  Wallet,
} from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { CURATED_KITS } from "@/lib/pricing";
import { FeaturedCampaign } from "./FeaturedCampaign";
import { FlashDealsBanner } from "./FlashDealsBanner";
import { ProductCard } from "./ProductCard";
import { ProductCarousel } from "./ProductCarousel";
import { QuickViewModal } from "./QuickViewModal";
import { useStore, type CatalogIndexItem } from "./StoreProvider";
import type { NavDepartment } from "./Header";

export interface HomeShelves {
  todaysDeals: CatalogIndexItem[];
  under499: CatalogIndexItem[];
  under999: CatalogIndexItem[];
  under1999: CatalogIndexItem[];
  bestDiscounts: CatalogIndexItem[];
  electronicsZone: CatalogIndexItem[];
  mensFashion: CatalogIndexItem[];
  womensFashion: CatalogIndexItem[];
  kidsCollection: CatalogIndexItem[];
  sportsEssentials: CatalogIndexItem[];
  marvelCollection: CatalogIndexItem[];
  gamingZone: CatalogIndexItem[];
  homeEssentials: CatalogIndexItem[];
  recommendedForYou: CatalogIndexItem[];
}

export function HomeClient({
  featuredProducts,
  heroProducts,
  departments,
  shelves,
}: {
  featuredProducts: CatalogIndexItem[];
  heroProducts: CatalogIndexItem[];
  departments: NavDepartment[];
  shelves: HomeShelves;
}) {
  const { state, catalogMap, clearRecentlyViewed, getEffectivePrice } = useStore();
  const [under1000, setUnder1000] = useState(false);
  const [sort, setSort] = useState<"featured" | "asc" | "desc" | "off">("featured");
  const [limit, setLimit] = useState(24);
  const [quickViewProduct, setQuickViewProduct] =
    useState<CatalogIndexItem | null>(null);

  const displayedProducts = useMemo(() => {
    let list = [...featuredProducts];
    if (under1000) {
      list = list.filter((p) => getEffectivePrice(p) < 100000);
    }
    if (sort === "asc") {
      list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    } else if (sort === "desc") {
      list.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
    } else if (sort === "off") {
      list.sort(
        (a, b) =>
          discountPercent(b.mrpPaise, getEffectivePrice(b)) -
          discountPercent(a.mrpPaise, getEffectivePrice(a))
      );
    }
    return list;
  }, [featuredProducts, under1000, sort, getEffectivePrice]);

  const recentItems = useMemo(
    () =>
      state.recentlyViewed
        .map((id) => catalogMap.get(id))
        .filter((x): x is CatalogIndexItem => Boolean(x))
        .slice(0, 8),
    [state.recentlyViewed, catalogMap]
  );

  // Derive Wishlist Recommendations locally from the same department(s) as saved items
  const wishlistRecs = useMemo(() => {
    if (state.saved.length === 0) return [];
    const savedSet = new Set(state.saved);
    const savedDepts = new Set(
      state.saved
        .map((id) => catalogMap.get(id)?.category)
        .filter((c): c is string => Boolean(c))
    );
    const out: CatalogIndexItem[] = [];
    for (const p of catalogMap.values()) {
      if (savedDepts.has(p.category) && !savedSet.has(p.id)) {
        out.push(p);
        if (out.length >= 8) break;
      }
    }
    return out;
  }, [state.saved, catalogMap]);

  return (
    <div className="space-y-8 lg:space-y-10">
      {/* Interactive Hero Campaign (auto-rotates every 6s with pause, swipe, click image/headline/price) */}
      <FeaturedCampaign heroProducts={heroProducts} />

      {/* Interactive Coupon Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f2e284] bg-[#fff9dd] px-4 py-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link
            href="/offers#coupon-DALTON10"
            className="inline-flex min-h-10 flex-wrap items-center gap-2 font-semibold text-[#191a16] hover:underline"
          >
            <TicketPercent className="h-5 w-5 shrink-0" />
            Save 10% on ₹999+ with{" "}
            <strong className="tracking-wide">DALTON10</strong>
          </Link>
          <Link
            href="/offers#coupon-PLAY150"
            className="inline-flex min-h-10 items-center gap-1 text-xs font-medium text-[#5c4a12] hover:underline"
          >
            <strong>PLAY150</strong> Sports ₹1,499+
          </Link>
          <Link
            href="/offers#coupon-WORK500"
            className="inline-flex min-h-10 items-center gap-1 text-xs font-medium text-[#5c4a12] hover:underline"
          >
            <strong>WORK500</strong> Computers ₹9,999+
          </Link>
        </div>
        <Link
          href="/offers"
          className="inline-flex items-center gap-1 whitespace-nowrap font-extrabold text-[#191a16] hover:underline"
        >
          See all offers
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Daily Deals Countdown & Discovery Shortcuts */}
      <FlashDealsBanner />

      {/* Quick Shopping Tools */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:gap-4">
        <Link
          href="/offers#kits"
          className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#efefec] bg-[#fafaf7] px-3.5 py-2.5 hover:border-[#191a16]"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#ffda24]">
            <Layers className="h-4 w-4 text-[#191a16]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-extrabold">
              Build a kit
            </span>
            <span className="block truncate text-[11px] text-[#5c5f58]">
              3 editable bundles
            </span>
          </span>
        </Link>
        <Link
          href="/offers#budget"
          className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#efefec] bg-[#fafaf7] px-3.5 py-2.5 hover:border-[#191a16]"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#ffda24]">
            <Wallet className="h-4 w-4 text-[#191a16]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-extrabold">
              Shop by budget
            </span>
            <span className="block truncate text-[11px] text-[#5c5f58]">
              Delivered price calc
            </span>
          </span>
        </Link>
        <Link
          href="/compare"
          className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#efefec] bg-[#fafaf7] px-3.5 py-2.5 hover:border-[#191a16]"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#ffda24]">
            <Scale className="h-4 w-4 text-[#191a16]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-extrabold">
              Compare items
            </span>
            <span className="block truncate text-[11px] text-[#5c5f58]">
              Up to 3 ({state.compareIds.length}/3)
            </span>
          </span>
        </Link>
        <Link
          href="/collections/marvel"
          className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-[#efefec] bg-[#fafaf7] px-3.5 py-2.5 hover:border-[#191a16]"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#191a16] text-xs font-extrabold text-[#ffda24]">
            MVL
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-extrabold">
              Marvel edit
            </span>
            <span className="block truncate text-[11px] text-[#5c5f58]">
              Bedding &amp; roadmap
            </span>
          </span>
        </Link>
      </div>

      {/* Continue Shopping / Recently Viewed */}
      {recentItems.length > 0 && (
        <section aria-labelledby="recent-heading">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2
              id="recent-heading"
              className="text-xl font-extrabold tracking-tight sm:text-2xl"
            >
              Continue shopping &amp; recently viewed
            </h2>
            <button
              type="button"
              onClick={clearRecentlyViewed}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e5e6e1] px-3 text-xs font-bold text-[#5c5f58] hover:text-[#191a16]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {recentItems.slice(0, 5).map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Featured Picks Grid (24 initial + Show more) */}
      <section aria-labelledby="featured-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2
              id="featured-heading"
              className="text-2xl font-extrabold tracking-tight sm:text-[26px]"
            >
              {under1000 ? "Under ₹1,000" : "Featured picks"}
            </h2>
            <span className="text-xs font-semibold text-[#5c5f58]">
              Showing {Math.min(limit, displayedProducts.length)} of{" "}
              {displayedProducts.length} items
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={under1000}
              onClick={() => {
                setUnder1000((v) => !v);
                setLimit(24);
              }}
              className={`min-h-[42px] rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                under1000
                  ? "border-[#e0b800] bg-[#fff3b6] text-[#191a16]"
                  : "border-[#e5e6e1] bg-white text-[#191a16] hover:bg-[#f6f6f3]"
              }`}
            >
              Under ₹1,000
            </button>

            <label className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3 text-xs font-bold">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#5c5f58]" />
              <select
                aria-label="Sort featured products"
                value={sort}
                onChange={(e) =>
                  setSort(e.target.value as "featured" | "asc" | "desc" | "off")
                }
                className="bg-transparent font-bold focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="asc">Price low to high</option>
                <option value="desc">Price high to low</option>
                <option value="off">Biggest discount</option>
              </select>
            </label>
          </div>
        </div>

        <div className="product-grid-shell">
          <div className="dalton-grid dalton-grid-full">
            {displayedProducts.slice(0, limit).map((p, idx) => (
              <ProductCard
                key={p.id}
                product={p}
                eager={idx < 4}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </div>

        {displayedProducts.length > limit && (
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={() => setLimit((prev) => prev + 24)}
              className="min-h-[46px] rounded-xl bg-[#ffda24] px-7 text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00]"
            >
              Show {Math.min(24, displayedProducts.length - limit)} more ·{" "}
              {limit} of {displayedProducts.length}
            </button>
          </div>
        )}
      </section>

      {/* Shop by Category — All 21 Departments */}
      <section aria-labelledby="depts-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="depts-heading"
            className="text-xl font-extrabold tracking-tight sm:text-2xl"
          >
            Shop by category ({departments.length} departments)
          </h2>
          <Link
            href="/categories"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-bold hover:underline"
          >
            Browse subcategories <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
          {departments.map((dept) => (
            <Link
              key={dept.slug}
              href={`/category/${dept.slug}`}
              className="flex min-h-[76px] min-w-0 items-center gap-2.5 overflow-hidden rounded-2xl border border-[#efefec] bg-white p-2.5 transition-colors hover:border-[#191a16] hover:bg-[#fff9dd]/40 sm:flex-col sm:items-start sm:p-3"
            >
              <img
                src={dept.coverImage}
                alt=""
                loading="lazy"
                className="h-12 w-12 shrink-0 rounded-xl bg-[#f6f6f3] object-contain p-1 sm:h-16 sm:w-full"
              />
              <div className="w-full min-w-0">
                <p className="truncate text-[12.5px] font-extrabold text-[#191a16]">
                  {dept.display}
                </p>
                <p className="text-[11px] font-semibold text-[#666962]">
                  {dept.demoProducts} items
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Dynamic Merchandising Carousels (distinct slices, real catalogue products) */}
      <ProductCarousel
        id="todays-deals"
        title="Today’s deals"
        subtitle="Real markdowns computed from illustrative demo MRP."
        products={shelves.todaysDeals}
        viewAllHref="/search?sort=discount"
        onQuickView={setQuickViewProduct}
        accentClass="bg-[#fff9dd]/60 border border-[#f2e284]"
      />

      <ProductCarousel
        id="under-499"
        title="Under ₹499"
        subtitle="Budget everyday picks."
        products={shelves.under499}
        viewAllHref="/search?maxPrice=499"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="under-999"
        title="Under ₹999"
        subtitle="Popular finds under a thousand."
        products={shelves.under999}
        viewAllHref="/search?minPrice=500&maxPrice=999"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="under-1999"
        title="Under ₹1,999"
        subtitle="Step-up upgrades eligible for DALTON10."
        products={shelves.under1999}
        viewAllHref="/search?minPrice=1000&maxPrice=1999"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="best-discounts"
        title="Best discounts"
        subtitle="Biggest percentage off MRP across departments."
        products={shelves.bestDiscounts}
        viewAllHref="/search?sort=discount"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="electronics-zone"
        title="Electronics zone"
        subtitle="Computers, mobiles, audio & accessories."
        products={shelves.electronicsZone}
        viewAllHref="/category/electronics"
        onQuickView={setQuickViewProduct}
        accentClass="bg-[#f6f6f3]"
      />

      <ProductCarousel
        id="mens-fashion"
        title="Men’s fashion"
        subtitle="Shirts, T-shirts, trousers & unisex matches."
        products={shelves.mensFashion}
        viewAllHref="/search?audience=Men&dept=fashion"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="womens-fashion"
        title="Women’s fashion"
        subtitle="Everyday styles, ethnic wear & unisex matches."
        products={shelves.womensFashion}
        viewAllHref="/search?audience=Women&dept=fashion"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="kids-collection"
        title="Kids collection"
        subtitle="Apparel, school bags, footwear & room finds."
        products={shelves.kidsCollection}
        viewAllHref="/category/kids"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="sports-essentials"
        title="Sports essentials"
        subtitle="Eligible for PLAY150 on Sports subtotals ₹1,499+."
        products={shelves.sportsEssentials}
        viewAllHref="/category/sports"
        onQuickView={setQuickViewProduct}
      />

      {/* Marvel Collection (ONLY verified real catalogue items DLT-799 & DLT-800) */}
      <section
        aria-labelledby="marvel-heading"
        className="rounded-3xl bg-[#191a16] p-5 text-white sm:p-7"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded bg-[#ffda24] px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#191a16]">
              Verified stock only
            </span>
            <h2
              id="marvel-heading"
              className="mt-1.5 text-xl font-extrabold tracking-tight sm:text-2xl"
            >
              Marvel collection
            </h2>
            <p className="text-xs text-white/75">
              Stocked Spider-Man bedding today; apparel &amp; footwear ideas stay in the
              unpublished admin roadmap.
            </p>
          </div>
          <Link
            href="/collections/marvel"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16]"
          >
            View Marvel edit <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:max-w-xl">
          {shelves.marvelCollection.map((p) => (
            <div key={p.id} className="text-[#191a16]">
              <ProductCard product={p} onQuickView={setQuickViewProduct} />
            </div>
          ))}
        </div>
      </section>

      <ProductCarousel
        id="gaming-zone"
        title="Gaming & entertainment zone"
        subtitle="Consoles, controllers, instruments & desk gear."
        products={shelves.gamingZone}
        viewAllHref="/category/entertainment"
        onQuickView={setQuickViewProduct}
      />

      <ProductCarousel
        id="home-essentials"
        title="Home essentials"
        subtitle="Kitchen, lighting, bedding, décor & desk."
        products={shelves.homeEssentials}
        viewAllHref="/category/home-living"
        onQuickView={setQuickViewProduct}
      />

      {/* Frequently Bought Together / Build Your Own Kit */}
      <section
        aria-labelledby="kits-heading"
        className="rounded-3xl bg-[#f6f6f3] p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="kits-heading"
              className="text-xl font-extrabold tracking-tight sm:text-2xl"
            >
              Frequently bought together · Build your own kit
            </h2>
            <p className="mt-1 text-xs text-[#5c5f58] sm:text-sm">
              Real SKUs grouped for easy setup. Toggle items, check stock, and apply the
              best coupon.
            </p>
          </div>
          <Link
            href="/offers#kits"
            className="text-xs font-extrabold underline underline-offset-4"
          >
            Customize all kits
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {CURATED_KITS.map((kit) => {
            const kitItems = kit.productIds
              .map((id) => catalogMap.get(id))
              .filter((x): x is CatalogIndexItem => Boolean(x));
            const rawSum = kitItems.reduce(
              (s, p) => s + getEffectivePrice(p),
              0
            );
            return (
              <Link
                key={kit.id}
                href={`/offers?kit=${kit.id}#kits`}
                className="flex min-w-0 flex-col rounded-2xl border border-[#e5e6e1] bg-white p-4 transition-shadow hover:shadow-md"
              >
                <div className="grid grid-cols-3 gap-2">
                  {kitItems.map((item) => (
                    <img
                      key={item.id}
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      className="aspect-square w-full min-w-0 max-w-[84px] rounded-xl border border-[#efefec] bg-[#fafaf7] object-cover"
                    />
                  ))}
                </div>
                <h3 className="mt-3 text-base font-extrabold">{kit.name}</h3>
                <p className="mt-1 text-xs text-[#5c5f58]">{kit.tagline}</p>
                <div className="mt-3 flex items-center justify-between border-t border-[#efefec] pt-3">
                  <span className="text-sm font-extrabold">
                    From {formatINR(rawSum)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#13724c]">
                    Edit kit <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {wishlistRecs.length > 0 && (
        <ProductCarousel
          id="wishlist-recs"
          title="Wishlist recommendations"
          subtitle="More from departments you saved."
          products={wishlistRecs}
          viewAllHref="/saved"
          onQuickView={setQuickViewProduct}
        />
      )}

      <ProductCarousel
        id="recommended-for-you"
        title="Recommended for you"
        subtitle="Cross-department picks from verified catalogue stock."
        products={shelves.recommendedForYou}
        viewAllHref="/search"
        onQuickView={setQuickViewProduct}
      />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </div>
  );
}
