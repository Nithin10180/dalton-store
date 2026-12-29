"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Scale,
  SlidersHorizontal,
  TicketPercent,
  Trash2,
  Wallet,
} from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { CURATED_KITS } from "@/lib/pricing";
import { ProductCard } from "./ProductCard";
import { useStore, type CatalogIndexItem } from "./StoreProvider";
import type { NavDepartment } from "./Header";

const HERO_META = [
  { id: "DLT-001", tag: "The audio edit", line1: "Big sound.", line2: "Small price.", bg: "#FFDA24", fg: "#191A16" },
  { id: "DLT-047", tag: "Running essentials", line1: "Pick up", line2: "the pace.", bg: "#B91C2E", fg: "#FFFFFF" },
  { id: "DLT-014", tag: "Desk essentials", line1: "Make every", line2: "key count.", bg: "#F1EEEB", fg: "#191A16" },
  { id: "DLT-026", tag: "The gaming edit", line1: "Ready for", line2: "round two?", bg: "#F5B914", fg: "#191A16" },
] as const;

export function HomeClient({
  featuredProducts,
  heroProducts,
  departments,
}: {
  featuredProducts: CatalogIndexItem[];
  heroProducts: CatalogIndexItem[];
  departments: NavDepartment[];
}) {
  const { state, catalogMap, clearRecentlyViewed, getEffectivePrice } = useStore();
  const [slide, setSlide] = useState(0);
  const [under1000, setUnder1000] = useState(false);
  const [sort, setSort] = useState<"featured" | "asc" | "desc" | "off">("featured");
  const [limit, setLimit] = useState(24);

  const heroMeta = HERO_META[slide] ?? HERO_META[0];
  const heroProd =
    heroProducts.find((p) => p.id === heroMeta.id) ?? heroProducts[0];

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
        .slice(0, 6),
    [state.recentlyViewed, catalogMap]
  );

  const heroPrice = heroProd ? getEffectivePrice(heroProd) : 0;
  const heroOff = heroProd
    ? discountPercent(Math.max(heroProd.mrpPaise, heroPrice), heroPrice)
    : 0;

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Responsive Yellow Hero Campaign (rotates ONLY on user input) */}
      {heroProd && (
        <section
          aria-label="Featured campaign"
          style={{ backgroundColor: heroMeta.bg, color: heroMeta.fg }}
          className="relative overflow-hidden rounded-3xl p-5 sm:p-7 lg:grid lg:min-h-[360px] lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-8 lg:p-10"
        >
          <div className="relative z-10 flex flex-col items-start gap-3 sm:gap-4">
            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em]">
              <span className="h-[2px] w-6 bg-current" aria-hidden="true" />
              {heroMeta.tag}
            </span>
            <h1 className="text-[clamp(2rem,5.8vw,4.35rem)] font-extrabold leading-[1.01] tracking-[-0.06em]">
              {heroMeta.line1}
              <br />
              {heroMeta.line2}
            </h1>
            <p className="max-w-md text-[13.5px] font-medium opacity-90 sm:text-[15px]">
              {heroProd.title} ·{" "}
              <strong className="font-extrabold">{formatINR(heroPrice)}</strong>
              {heroProd.mrpPaise > heroPrice && (
                <s className="ml-2 opacity-70">{formatINR(heroProd.mrpPaise)}</s>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={`/product/${heroProd.slug}`}
                style={{ backgroundColor: heroMeta.fg, color: heroMeta.bg }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-extrabold transition-opacity hover:opacity-90"
              >
                Shop now
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/offers"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-current/25 px-4 text-xs font-extrabold hover:bg-black/5"
              >
                View coupons
              </Link>
            </div>
          </div>

          <div className="relative mt-5 flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl bg-white/15 lg:mt-0 lg:aspect-[16/11] lg:bg-transparent">
            <img
              src={heroProd.image}
              alt={heroProd.imageAlt}
              width={heroProd.width}
              height={heroProd.height}
              loading="eager"
              fetchPriority="high"
              className="h-full w-full rounded-2xl object-cover lg:shadow-lg"
            />
            {heroOff > 0 && (
              <div className="absolute right-3 top-3 grid h-16 w-16 rotate-[10deg] place-content-center rounded-full bg-white text-center text-[#191a16] shadow-md sm:h-20 sm:w-20">
                <span className="text-lg font-extrabold leading-none tracking-tight sm:text-2xl">
                  {heroOff}%
                </span>
                <span className="text-[10px] font-extrabold uppercase sm:text-xs">
                  OFF
                </span>
              </div>
            )}
          </div>

          {/* Slide controls (user-driven only) */}
          <div className="mt-4 flex items-center justify-end gap-2 lg:absolute lg:bottom-5 lg:right-6 lg:mt-0">
            <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-[#191a16]">
              0{slide + 1} / 0{HERO_META.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setSlide((prev) => (prev - 1 + HERO_META.length) % HERO_META.length)
              }
              aria-label="Previous campaign"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#191a16] shadow-sm hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSlide((prev) => (prev + 1) % HERO_META.length)}
              aria-label="Next campaign"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#191a16] shadow-sm hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Compact Coupon Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f2e284] bg-[#fff9dd] px-4 py-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-2 font-semibold text-[#191a16]">
            <TicketPercent className="h-5 w-5 shrink-0" />
            Save 10% on ₹999+ with <strong className="tracking-wide">DALTON10</strong>
          </span>
          <span className="hidden text-xs font-medium text-[#5c4a12] md:inline">
            • <strong>PLAY150</strong> Sports ₹1,499+ • <strong>WORK500</strong> Computers ₹9,999+
          </span>
        </div>
        <Link
          href="/offers"
          className="inline-flex items-center gap-1 whitespace-nowrap font-extrabold text-[#191a16] hover:underline"
        >
          See all offers
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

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
            <span className="block truncate text-[13px] font-extrabold">Build a kit</span>
            <span className="block truncate text-[11px] text-[#5c5f58]">3 editable bundles</span>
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
            <span className="block truncate text-[13px] font-extrabold">Shop by budget</span>
            <span className="block truncate text-[11px] text-[#5c5f58]">Delivered price calc</span>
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
            <span className="block truncate text-[13px] font-extrabold">Compare items</span>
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
            <span className="block truncate text-[13px] font-extrabold">Marvel edit</span>
            <span className="block truncate text-[11px] text-[#5c5f58]">Bedding &amp; roadmap</span>
          </span>
        </Link>
      </div>

      {/* Featured Picks Shelf */}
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
              <ProductCard key={p.id} product={p} eager={idx < 4} />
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

      {/* Curated Kits Band */}
      <section aria-labelledby="kits-heading" className="rounded-3xl bg-[#f6f6f3] p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="kits-heading" className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Curated editable kits
            </h2>
            <p className="mt-1 text-xs text-[#5c5f58] sm:text-sm">
              Real SKUs grouped for easy setup. Remove pieces, check stock, and apply the best coupon.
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
            const rawSum = kitItems.reduce((s, p) => s + getEffectivePrice(p), 0);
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

      {/* Browse all 21 departments */}
      <section aria-labelledby="depts-heading">
        <h2 id="depts-heading" className="text-xl font-extrabold tracking-tight sm:text-2xl">
          All 21 departments
        </h2>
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

      {/* Recently Viewed (clearable) */}
      {recentItems.length > 0 && (
        <section aria-labelledby="recent-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="recent-heading" className="text-xl font-extrabold tracking-tight">
              Recently viewed
            </h2>
            <button
              type="button"
              onClick={clearRecentlyViewed}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e5e6e1] px-3 text-xs font-bold text-[#5c5f58] hover:text-[#191a16]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear history
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {recentItems.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
