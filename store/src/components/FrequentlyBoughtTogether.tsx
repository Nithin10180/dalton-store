"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Plus, ShoppingCart } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { calculateQuote, isSensitiveProduct } from "@/lib/pricing";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

/**
 * Amazon-style "Frequently Bought Together" checkbox bundle pairing the active
 * product with up to 2 complementary in-stock non-sensitive catalogue items.
 */
export function FrequentlyBoughtTogether({
  mainProduct,
  mainSelectedSku,
}: {
  mainProduct: CatalogIndexItem;
  mainSelectedSku: string;
}) {
  const {
    catalogMap,
    disabledCouponSet,
    getEffectivePrice,
    getEffectiveStock,
    isArchived,
    addManyToCart,
    showToast,
  } = useStore();

  const companions = useMemo<CatalogIndexItem[]>(() => {
    if (isSensitiveProduct(mainProduct)) return [];
    const list: CatalogIndexItem[] = [];
    for (const p of catalogMap.values()) {
      if (p.id === mainProduct.id || isArchived(p.id) || isSensitiveProduct(p)) continue;
      if (p.category !== mainProduct.category) continue;
      if (p.subcategory === mainProduct.subcategory) continue;
      const hasStock = p.variants.some((v) => getEffectiveStock(p.id, v.sku, v.stock) > 0);
      if (!hasStock) continue;
      list.push(p);
    }
    list.sort(
      (a, b) =>
        Math.abs(getEffectivePrice(a) - getEffectivePrice(mainProduct)) -
        Math.abs(getEffectivePrice(b) - getEffectivePrice(mainProduct))
    );
    return list.slice(0, 2);
  }, [catalogMap, mainProduct, getEffectivePrice, getEffectiveStock, isArchived]);

  const [selectedIds, setSelectedIds] = useState<string[]>(() => [
    mainProduct.id,
    ...companions.map((c) => c.id),
  ]);

  if (companions.length === 0) return null;

  const bundleItems = [mainProduct, ...companions];
  const checkedItems = bundleItems.filter((p) => selectedIds.includes(p.id));

  const quote = calculateQuote(
    checkedItems.map((p) => ({
      category: p.category,
      pricePaise: getEffectivePrice(p),
      mrpPaise: Math.max(p.mrpPaise, getEffectivePrice(p)),
      quantity: 1,
    })),
    undefined,
    disabledCouponSet
  );

  const finalDiscount = quote.bestCoupon?.discountPaise ?? 0;
  const finalTotal = quote.subtotalPaise - finalDiscount + quote.shippingPaise;

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddBundle = () => {
    const lines = checkedItems
      .map((p) => {
        const sku =
          p.id === mainProduct.id && mainSelectedSku
            ? mainSelectedSku
            : p.variants.find((v) => getEffectiveStock(p.id, v.sku, v.stock) > 0)?.sku ??
              p.variants[0]?.sku ??
              "";
        return { productId: p.id, sku, quantity: 1 };
      })
      .filter((l) => Boolean(l.sku));

    if (lines.length === 0) return;
    const res = addManyToCart(lines);
    if (!res.ok) showToast(res.message);
  };

  return (
    <section className="rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 sm:p-6">
      <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">
        Frequently bought together
      </h2>
      <p className="mt-0.5 text-xs text-[#5c5f58]">
        Paired from real in-stock {mainProduct.category} items. Uncheck any item you do not need.
      </p>

      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {bundleItems.map((p, idx) => {
            const checked = selectedIds.includes(p.id);
            return (
              <React.Fragment key={p.id}>
                {idx > 0 && <Plus className="h-4 w-4 shrink-0 text-[#666962]" />}
                <div
                  className={`flex w-[142px] flex-col rounded-2xl border bg-white p-2.5 sm:w-[158px] ${
                    checked ? "border-[#191a16]" : "border-[#e5e6e1] opacity-60"
                  }`}
                >
                  <label className="mb-1.5 flex cursor-pointer items-center gap-1.5 text-[10.5px] font-bold">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(p.id)}
                      className="h-3.5 w-3.5 accent-[#191a16]"
                    />
                    <span className="truncate">{idx === 0 ? "This item" : "Pair with"}</span>
                  </label>
                  <Link href={`/product/${p.slug}`}>
                    <img
                      src={p.image}
                      alt={p.imageAlt}
                      className="aspect-square w-full rounded-xl bg-[#fafaf7] object-contain p-1.5"
                    />
                    <p className="mt-1.5 line-clamp-1 text-[11.5px] font-extrabold hover:underline">
                      {p.title}
                    </p>
                  </Link>
                  <p className="text-xs font-extrabold text-[#13724c]">
                    {formatINR(getEffectivePrice(p))}
                  </p>
                </div>
              </React.Fragment>
            );
          })}
        </div>

        <div className="min-w-[230px] space-y-2.5 rounded-2xl border border-[#e5e6e1] bg-white p-4">
          <div className="text-xs text-[#5c5f58]">
            Total for <strong>{checkedItems.length}</strong> selected item(s):
          </div>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#191a16]">
              {formatINR(finalTotal)}
            </span>
            {quote.bestCoupon && (
              <span className="inline-flex items-center gap-0.5 rounded bg-[#eaf6ef] px-1.5 py-0.5 text-[10.5px] font-bold text-[#13724c]">
                <Check className="h-3 w-3" /> {quote.bestCoupon.code} ready
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={checkedItems.length === 0}
            onClick={handleAddBundle}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-45"
          >
            <ShoppingCart className="h-4 w-4" />
            Add {checkedItems.length} selected to bag
          </button>
        </div>
      </div>
    </section>
  );
}
