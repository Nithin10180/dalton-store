"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "./ProductCard";
import type { CatalogIndexItem } from "./StoreProvider";
import type { Department } from "@/lib/types";

export interface ActiveFilterState {
  q?: string;
  dept?: string;
  group?: string;
  audience?: string;
  brand?: string;
  size?: string;
  minPrice?: string;
  maxPrice?: string;
  minDiscount?: string;
  inStock?: boolean;
  sort?: string;
}

export function CatalogBrowser({
  title,
  subtitle,
  items,
  total,
  departments,
  availableGroups,
  availableBrands,
  availableSizes,
  activeFilters,
  basePath,
  correctedQuery,
  relaxationSuggestions,
  relatedAlternatives,
}: {
  title: string;
  subtitle?: string;
  items: CatalogIndexItem[];
  total: number;
  departments: Department[];
  availableGroups: string[];
  availableBrands: string[];
  availableSizes: string[];
  activeFilters: ActiveFilterState;
  basePath: string;
  correctedQuery?: string | null;
  relaxationSuggestions?: { label: string; removeFilter: string }[];
  relatedAlternatives?: string[];
}) {
  const router = useRouter();
  const [limit, setLimit] = useState(24);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [minInput, setMinInput] = useState(activeFilters.minPrice ?? "");
  const [maxInput, setMaxInput] = useState(activeFilters.maxPrice ?? "");

  const pushFilters = (patch: Partial<ActiveFilterState>) => {
    const merged: ActiveFilterState = { ...activeFilters, ...patch };
    const sp = new URLSearchParams();
    if (merged.q) sp.set("q", merged.q);
    if (merged.dept && basePath === "/search") sp.set("dept", merged.dept);
    if (merged.group) sp.set("group", merged.group);
    if (merged.audience) sp.set("audience", merged.audience);
    if (merged.brand) sp.set("brand", merged.brand);
    if (merged.size) sp.set("size", merged.size);
    if (merged.minPrice) sp.set("minPrice", merged.minPrice);
    if (merged.maxPrice) sp.set("maxPrice", merged.maxPrice);
    if (merged.minDiscount) sp.set("minDiscount", merged.minDiscount);
    if (merged.inStock) sp.set("inStock", "true");
    if (merged.sort && merged.sort !== "relevance" && merged.sort !== "featured") {
      sp.set("sort", merged.sort);
    }
    setLimit(24);
    const qs = sp.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  const activeChips: { label: string; onRemove: () => void }[] = [];
  if (activeFilters.audience) {
    activeChips.push({
      label: `Shopper: ${activeFilters.audience}`,
      onRemove: () => pushFilters({ audience: undefined }),
    });
  }
  if (activeFilters.group) {
    activeChips.push({
      label: `Group: ${activeFilters.group}`,
      onRemove: () => pushFilters({ group: undefined }),
    });
  }
  if (activeFilters.brand) {
    activeChips.push({
      label: `Brand: ${activeFilters.brand}`,
      onRemove: () => pushFilters({ brand: undefined }),
    });
  }
  if (activeFilters.size) {
    activeChips.push({
      label: `Size: ${activeFilters.size}`,
      onRemove: () => pushFilters({ size: undefined }),
    });
  }
  if (activeFilters.minPrice || activeFilters.maxPrice) {
    activeChips.push({
      label: `Price: ₹${activeFilters.minPrice || "0"} – ₹${activeFilters.maxPrice || "Any"}`,
      onRemove: () => pushFilters({ minPrice: undefined, maxPrice: undefined }),
    });
  }
  if (activeFilters.minDiscount) {
    activeChips.push({
      label: `${activeFilters.minDiscount}%+ off`,
      onRemove: () => pushFilters({ minDiscount: undefined }),
    });
  }
  if (activeFilters.inStock) {
    activeChips.push({
      label: "In stock only",
      onRemove: () => pushFilters({ inStock: undefined }),
    });
  }

  const filterControls = (
    <div className="space-y-5 text-[13px]">
      {basePath === "/search" && (
        <div>
          <h3 className="font-extrabold text-[#191a16]">Department</h3>
          <select
            aria-label="Filter by department"
            value={activeFilters.dept ?? ""}
            onChange={(e) =>
              pushFilters({ dept: e.target.value || undefined, group: undefined })
            }
            className="mt-2 h-11 w-full rounded-xl border border-[#e5e6e1] bg-white px-3 font-semibold"
          >
            <option value="">All 21 departments</option>
            {departments.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.display}
              </option>
            ))}
          </select>
        </div>
      )}

      {availableGroups.length > 0 && (
        <div>
          <h3 className="font-extrabold text-[#191a16]">Subcategory</h3>
          <select
            aria-label="Filter by subcategory"
            value={activeFilters.group ?? ""}
            onChange={(e) => pushFilters({ group: e.target.value || undefined })}
            className="mt-2 h-11 w-full rounded-xl border border-[#e5e6e1] bg-white px-3 font-semibold"
          >
            <option value="">All subcategories</option>
            {availableGroups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <h3 className="font-extrabold text-[#191a16]">Shopper</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {["Men", "Women", "Kids", "Unisex", "Family"].map((aud) => {
            const on = activeFilters.audience === aud;
            return (
              <button
                key={aud}
                type="button"
                aria-pressed={on}
                onClick={() => pushFilters({ audience: on ? undefined : aud })}
                className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-bold ${
                  on
                    ? "border-[#191a16] bg-[#191a16] text-white"
                    : "border-[#e5e6e1] bg-white hover:border-[#191a16]"
                }`}
              >
                {aud}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-[#666962]">
          Unisex items appear under both Men and Women.
        </p>
      </div>

      <div>
        <h3 className="font-extrabold text-[#191a16]">Price (₹)</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: "Under ₹500", max: "500" },
            { label: "Under ₹1,000", max: "1000" },
            { label: "Under ₹2,500", max: "2500" },
            { label: "Under ₹10,000", max: "10000" },
          ].map((preset) => (
            <button
              key={preset.max}
              type="button"
              onClick={() => {
                setMinInput("");
                setMaxInput(preset.max);
                pushFilters({ minPrice: undefined, maxPrice: preset.max });
              }}
              className="rounded-lg border border-[#e5e6e1] bg-white px-2.5 py-1.5 text-[11.5px] font-bold hover:border-[#191a16]"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <form
          className="mt-2.5 grid grid-cols-[1fr_1fr_auto] gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            pushFilters({
              minPrice: minInput || undefined,
              maxPrice: maxInput || undefined,
            });
          }}
        >
          <input
            type="number"
            min={0}
            placeholder="Min"
            aria-label="Minimum price in rupees"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
            className="h-10 min-w-0 rounded-lg border border-[#e5e6e1] px-2 text-xs font-semibold"
          />
          <input
            type="number"
            min={0}
            placeholder="Max"
            aria-label="Maximum price in rupees"
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value)}
            className="h-10 min-w-0 rounded-lg border border-[#e5e6e1] px-2 text-xs font-semibold"
          />
          <button
            type="submit"
            className="h-10 rounded-lg bg-[#ffda24] px-3 text-xs font-extrabold text-[#191a16]"
          >
            Go
          </button>
        </form>
      </div>

      <div>
        <h3 className="font-extrabold text-[#191a16]">Discount</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {["20", "30", "40", "50"].map((pct) => {
            const on = activeFilters.minDiscount === pct;
            return (
              <button
                key={pct}
                type="button"
                aria-pressed={on}
                onClick={() => pushFilters({ minDiscount: on ? undefined : pct })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                  on
                    ? "border-[#13724c] bg-[#eaf6ef] text-[#13724c]"
                    : "border-[#e5e6e1] bg-white"
                }`}
              >
                {pct}%+
              </button>
            );
          })}
        </div>
      </div>

      {availableBrands.length > 0 && (
        <div>
          <h3 className="font-extrabold text-[#191a16]">Brand</h3>
          <select
            aria-label="Filter by brand"
            value={activeFilters.brand ?? ""}
            onChange={(e) => pushFilters({ brand: e.target.value || undefined })}
            className="mt-2 h-11 w-full rounded-xl border border-[#e5e6e1] bg-white px-3 font-semibold"
          >
            <option value="">All brands</option>
            {availableBrands.slice(0, 80).map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      {availableSizes.length > 0 && (
        <div>
          <h3 className="font-extrabold text-[#191a16]">Size / Option</h3>
          <select
            aria-label="Filter by size"
            value={activeFilters.size ?? ""}
            onChange={(e) => pushFilters({ size: e.target.value || undefined })}
            className="mt-2 h-11 w-full rounded-xl border border-[#e5e6e1] bg-white px-3 font-semibold"
          >
            <option value="">All sizes</option>
            {availableSizes.slice(0, 60).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      <label className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#e5e6e1] bg-white px-3 font-bold">
        <input
          type="checkbox"
          checked={Boolean(activeFilters.inStock)}
          onChange={(e) =>
            pushFilters({ inStock: e.target.checked ? true : undefined })
          }
          className="h-4 w-4 accent-[#191a16]"
        />
        <span>In stock only</span>
      </label>

      {activeChips.length > 0 && (
        <button
          type="button"
          onClick={() => router.push(activeFilters.q ? `${basePath}?q=${encodeURIComponent(activeFilters.q)}` : basePath)}
          className="min-h-[42px] w-full rounded-xl border border-[#191a16] text-xs font-extrabold hover:bg-[#f6f6f3]"
        >
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Desktop persistent left filter sidebar */}
      <aside
        aria-label="Filters"
        className="hidden h-fit rounded-2xl border border-[#efefec] bg-[#fafaf7] p-4 lg:sticky lg:top-[132px] lg:block lg:max-h-[calc(100dvh-150px)] lg:overflow-y-auto"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#191a16]">
            Filters
          </h2>
          {activeChips.length > 0 && (
            <span className="rounded-full bg-[#ffda24] px-2 py-0.5 text-[11px] font-extrabold">
              {activeChips.length}
            </span>
          )}
        </div>
        {filterControls}
      </aside>

      {/* Main results column */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-[28px]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-xs text-[#5c5f58] sm:text-sm">{subtitle}</p>
            )}
            <p className="mt-1 text-xs font-semibold text-[#5c5f58]" aria-live="polite">
              {total} {total === 1 ? "result" : "results"}
              {correctedQuery ? ` • Showing closest match for "${correctedQuery}"` : ""}
            </p>
          </div>

          <div className="sticky top-[106px] z-20 flex w-full flex-wrap items-center gap-2 rounded-2xl border border-[#e5e6e1] bg-white/95 p-2 shadow-sm backdrop-blur lg:static lg:w-auto lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3.5 text-xs font-extrabold lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeChips.length > 0 && (
                <span className="rounded-full bg-[#ffda24] px-1.5 py-0.5 text-[10px]">
                  {activeChips.length}
                </span>
              )}
            </button>

            <label className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3 text-xs font-bold">
              <span className="hidden text-[#5c5f58] sm:inline">Sort:</span>
              <select
                aria-label="Sort results"
                value={activeFilters.sort ?? (activeFilters.q ? "relevance" : "featured")}
                onChange={(e) => pushFilters({ sort: e.target.value })}
                className="bg-transparent font-bold focus:outline-none"
              >
                <option value="relevance">Relevance</option>
                <option value="featured">Featured</option>
                <option value="price_asc">Price low to high</option>
                <option value="price_desc">Price high to low</option>
                <option value="discount">Biggest discount</option>
              </select>
            </label>
          </div>
        </div>

        {/* Active removable filter chips */}
        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#e5e6e1] bg-[#fff9dd] px-3 text-xs font-bold text-[#191a16] hover:bg-[#ffda24]"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        )}

        {/* Results grid */}
        {items.length > 0 ? (
          <>
            <div className="mt-5 dalton-sidebar-grid">
              {items.slice(0, limit).map((p, idx) => (
                <ProductCard key={p.id} product={p} eager={idx < 4} />
              ))}
            </div>
            {items.length > limit && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setLimit((prev) => prev + 24)}
                  className="min-h-[46px] rounded-xl bg-[#ffda24] px-7 text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00]"
                >
                  Show {Math.min(24, items.length - limit)} more · {limit} of{" "}
                  {items.length}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="mt-8 rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
            <h2 className="text-xl font-extrabold">No matching products found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#5c5f58]">
              Try removing an individual filter or searching with another term. We never
              substitute unrelated products.
            </p>
            {relaxationSuggestions && relaxationSuggestions.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {relaxationSuggestions.map((s) => (
                  <button
                    key={s.removeFilter}
                    type="button"
                    onClick={() => {
                      if (s.removeFilter === "audience") pushFilters({ audience: undefined });
                      else if (s.removeFilter === "brand") pushFilters({ brand: undefined });
                      else if (s.removeFilter === "subcategory") pushFilters({ group: undefined });
                      else if (s.removeFilter === "department") router.push(`/search${activeFilters.q ? `?q=${encodeURIComponent(activeFilters.q)}` : ""}`);
                      else if (s.removeFilter === "size") pushFilters({ size: undefined });
                      else if (s.removeFilter === "maxPrice") pushFilters({ maxPrice: undefined, q: activeFilters.q?.replace(/\b(under|below)\s+\d+/i, "").trim() });
                      else if (s.removeFilter === "minDiscount") pushFilters({ minDiscount: undefined });
                    }}
                    className="rounded-xl border border-[#191a16] bg-white px-4 py-2 text-xs font-extrabold hover:bg-[#fff9dd]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            {relatedAlternatives && relatedAlternatives.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {relatedAlternatives.map((alt) =>
                  alt === "Show available Marvel items" ? (
                    <Link
                      key={alt}
                      href="/collections/marvel"
                      className="rounded-xl bg-[#ffda24] px-4 py-2 text-xs font-extrabold text-[#191a16]"
                    >
                      {alt}
                    </Link>
                  ) : (
                    <Link
                      key={alt}
                      href={`/search?q=${encodeURIComponent(alt)}`}
                      className="rounded-xl bg-white px-4 py-2 text-xs font-bold underline underline-offset-2"
                    >
                      Try “{alt}”
                    </Link>
                  )
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile / Tablet filter drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <div
            className="flex-1"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="flex h-full w-full max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e5e6e1] px-4 py-3">
              <h2 className="text-base font-extrabold">Filters</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f6f6f3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{filterControls}</div>
            <div className="border-t border-[#e5e6e1] p-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16]"
              >
                Show {total} results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
