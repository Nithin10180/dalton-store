"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Scale, ShoppingCart, Trash2 } from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { useStore, type CatalogIndexItem } from "@/components/StoreProvider";

export default function ComparePage() {
  const {
    state,
    catalogMap,
    toggleCompare,
    clearCompare,
    addToCart,
    openVariantModal,
    getEffectivePrice,
    getEffectiveStock,
  } = useStore();

  const items = state.compareIds
    .map((id) => catalogMap.get(id))
    .filter((p): p is CatalogIndexItem => Boolean(p));
  const [diffOnly, setDiffOnly] = useState(false);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
        <Scale className="mx-auto h-10 w-10 text-[#5c5f58]" />
        <h1 className="mt-3 text-2xl font-extrabold">Compare up to 3 items</h1>
        <p className="mt-2 text-sm text-[#5c5f58]">
          Open any product page and choose <strong>Add to compare</strong>. All compared
          items must belong to the same department so specs stay aligned.
        </p>
        <Link
          href="/search"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold text-[#191a16]"
        >
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Compare {items[0]?.category} ({items.length}/3)
          </h1>
          <p className="text-xs text-[#5c5f58]">
            Missing specs are marked “Not provided”. Swipe horizontally on narrow phones.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#e5e6e1] bg-white px-3.5 text-xs font-bold">
            <input
              type="checkbox"
              checked={diffOnly}
              onChange={(e) => setDiffOnly(e.target.checked)}
              className="h-4 w-4 accent-[#191a16]"
            />
            Differences only
          </label>
          <button
            type="button"
            onClick={clearCompare}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] px-4 text-xs font-bold hover:bg-[#f6f6f3]"
          >
            <Trash2 className="h-4 w-4" /> Clear all
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-[#e5e6e1] bg-white">
        <table className="w-full min-w-[600px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#e5e6e1] bg-[#fafaf7]">
              <th className="w-40 p-4 text-xs font-extrabold uppercase tracking-wider text-[#5c5f58]">
                Attribute
              </th>
              {items.map((p) => (
                <th key={p.id} className="p-4 align-top">
                  <div className="flex flex-col gap-2">
                    <img
                      src={p.image}
                      alt={p.imageAlt}
                      className="h-28 w-28 rounded-xl border border-[#efefec] bg-white object-contain p-2"
                    />
                    <Link
                      href={`/product/${p.slug}`}
                      className="text-sm font-extrabold hover:underline"
                    >
                      {p.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleCompare(p)}
                      className="w-fit text-xs font-bold text-[#9c3036] underline"
                    >
                      Remove
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efefec]">
            {(() => {
              const lowestPrice = Math.min(...items.map((x) => getEffectivePrice(x)));
              const rows: { label: string; vals: string[]; render: (p: CatalogIndexItem) => React.ReactNode }[] = [
                {
                  label: "Selling price",
                  vals: items.map((p) => String(getEffectivePrice(p))),
                  render: (p) => {
                    const eff = getEffectivePrice(p);
                    return (
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span className="text-base font-extrabold">{formatINR(eff)}</span>
                        {items.length > 1 && eff === lowestPrice && (
                          <span className="rounded bg-[#eaf6ef] px-1.5 py-0.5 text-[10px] font-extrabold text-[#13724c]">
                            Lowest
                          </span>
                        )}
                      </span>
                    );
                  },
                },
                {
                  label: "MRP / Discount",
                  vals: items.map((p) => `${p.mrpPaise}:${discountPercent(p.mrpPaise, getEffectivePrice(p))}`),
                  render: (p) => (
                    <>
                      <s>{formatINR(p.mrpPaise)}</s>{" "}
                      <span className="font-bold text-[#13724c]">
                        {discountPercent(p.mrpPaise, getEffectivePrice(p))}% off
                      </span>
                    </>
                  ),
                },
                {
                  label: "Brand",
                  vals: items.map((p) => p.brand || "Not provided"),
                  render: (p) => <span className="font-semibold">{p.brand || "Not provided"}</span>,
                },
                {
                  label: "Subcategory",
                  vals: items.map((p) => p.subcategory || "Not provided"),
                  render: (p) => p.subcategory || "Not provided",
                },
                {
                  label: "Shopper",
                  vals: items.map((p) => p.audience || "Not provided"),
                  render: (p) => p.audience || "Not provided",
                },
                {
                  label: "Demo stock",
                  vals: items.map((p) => String(p.variants.reduce((s, v) => s + getEffectiveStock(p.id, v.sku, v.stock), 0))),
                  render: (p) => {
                    const total = p.variants.reduce((s, v) => s + getEffectiveStock(p.id, v.sku, v.stock), 0);
                    return (
                      <span className="font-semibold text-[#13724c]">
                        {total} units across {p.variants.length} {p.variants.length === 1 ? "variant" : "variants"}
                      </span>
                    );
                  },
                },
                {
                  label: "Options",
                  vals: items.map((p) => p.optionName ? p.variants.map((v) => v.label).join(", ") : "Standard"),
                  render: (p) => (
                    <span className="text-xs">
                      {p.optionName ? p.variants.map((v) => v.label).join(", ") : "Standard"}
                    </span>
                  ),
                },
              ];

              const visibleRows = diffOnly
                ? rows.filter((r) => new Set(r.vals).size > 1)
                : rows;

              return visibleRows.map((r) => (
                <tr key={r.label}>
                  <td className="p-4 font-bold text-[#5c5f58]">{r.label}</td>
                  {items.map((p) => (
                    <td key={p.id} className="p-4">{r.render(p)}</td>
                  ))}
                </tr>
              ));
            })()}
            <tr>
              <td className="p-4 font-bold text-[#5c5f58]">Action</td>
              {items.map((p) => (
                <td key={p.id} className="p-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (p.optionName || p.variants.length > 1) {
                        openVariantModal(p);
                      } else if (p.variants[0]) {
                        addToCart(p.id, p.variants[0].sku, 1);
                      }
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16]"
                  >
                    <ShoppingCart className="h-4 w-4" />
                    Add to cart
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
