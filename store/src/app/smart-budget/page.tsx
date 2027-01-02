"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Lock, RefreshCw, ShoppingCart, Sparkles, Unlock } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { BUDGET_PRESETS, generateBudgetCombinations } from "@/lib/smart-budget";
import { useStore } from "@/components/StoreProvider";

export default function SmartBudgetPage() {
  const {
    catalogMap,
    disabledCouponSet,
    getEffectivePrice,
    addManyToCart,
    saveCustomKit,
    showToast,
  } = useStore();

  const [presetId, setPresetId] = useState(BUDGET_PRESETS[0]!.id);
  const [budgetRupees, setBudgetRupees] = useState("2500");
  const [preferredText, setPreferredText] = useState("");
  const [lockedBySlot, setLockedBySlot] = useState<Record<string, { productId: string; sku: string }>>({});
  const [activeComboIdx, setActiveComboIdx] = useState(0);

  const products = useMemo(() => [...catalogMap.values()], [catalogMap]);
  const preset = useMemo(
    () => BUDGET_PRESETS.find((p) => p.id === presetId) ?? BUDGET_PRESETS[0]!,
    [presetId]
  );
  const budgetPaise = Math.max(49900, Math.round((Number(budgetRupees) || 2500) * 100));

  const { combos, candidatePools } = useMemo(
    () =>
      generateBudgetCombinations({
        products,
        preset,
        budgetPaise,
        preferredText,
        lockedBySlot,
        disabledCoupons: disabledCouponSet,
        getPrice: getEffectivePrice,
      }),
    [products, preset, budgetPaise, preferredText, lockedBySlot, disabledCouponSet, getEffectivePrice]
  );

  const activeCombo = combos[activeComboIdx] ?? combos[0] ?? null;

  const swapSlot = (slotLabel: string, currentProductId: string) => {
    const pool = candidatePools[slotLabel] ?? [];
    if (pool.length <= 1) return;
    const idx = pool.findIndex((p) => p.id === currentProductId);
    const next = pool[(idx + 1) % pool.length];
    if (!next) return;
    const sku = next.variants.find((v) => v.stock > 0)?.sku ?? next.variants[0]?.sku;
    if (!sku) return;
    setLockedBySlot((prev) => ({
      ...prev,
      [slotLabel]: { productId: next.id, sku },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#ffda24] p-5 text-[#191a16] sm:p-7">
        <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
          <Sparkles className="h-4 w-4" /> DALTON Smart Budget Builder
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Build complete setups inside your exact rupee budget
        </h1>
        <p className="mt-1 max-w-2xl text-xs font-medium text-[#3d3106] sm:text-sm">
          Uses real catalogue items, integer-paise pricing, delivery fees, and coupon rules.
          Never exceeds your budget silently.
        </p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-3 rounded-3xl border border-[#e5e6e1] bg-white p-5 sm:grid-cols-3">
        <label className="text-xs font-bold">
          Shopping purpose
          <select
            value={presetId}
            onChange={(e) => {
              const next = BUDGET_PRESETS.find((p) => p.id === e.target.value);
              setPresetId(e.target.value);
              setLockedBySlot({});
              setActiveComboIdx(0);
              if (next) setBudgetRupees(String(Math.round(next.defaultBudgetPaise / 100)));
            }}
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm font-semibold"
          >
            {BUDGET_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Total budget (₹)
          <input
            type="number"
            min={500}
            step={100}
            value={budgetRupees}
            onChange={(e) => setBudgetRupees(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm font-extrabold"
          />
        </label>
        <label className="text-xs font-bold">
          Preferred brand / colour / keyword
          <input
            type="text"
            value={preferredText}
            onChange={(e) => setPreferredText(e.target.value)}
            placeholder="e.g. black, wireless, cotton"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm font-normal"
          />
        </label>
      </div>

      {combos.length === 0 ? (
        <div className="rounded-3xl border border-[#e5a8ab] bg-[#fff4f4] p-6 text-center text-sm font-bold text-[#9c3036]">
          No valid combination fits within {formatINR(budgetPaise)}. Increase the budget or unlock
          higher-priced items.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {combos.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveComboIdx(idx)}
                className={`min-h-[42px] rounded-xl border px-4 text-xs font-extrabold ${
                  activeCombo?.id === c.id
                    ? "border-[#191a16] bg-[#191a16] text-white"
                    : "border-[#e5e6e1] bg-white hover:bg-[#f6f6f3]"
                }`}
              >
                {c.title} · {formatINR(c.totalPaise)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setLockedBySlot({});
                setActiveComboIdx(0);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3.5 text-xs font-bold hover:bg-[#f6f6f3]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Regenerate
            </button>
          </div>

          {activeCombo && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeCombo.items.map((item) => {
                  const locked = Boolean(lockedBySlot[item.slotLabel]);
                  return (
                    <div key={`${item.slotLabel}-${item.product.id}`} className="flex flex-col gap-2.5 rounded-2xl border border-[#e5e6e1] bg-white p-4">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#5c5f58]">
                        <span>{item.slotLabel}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setLockedBySlot((prev) => {
                              const next = { ...prev };
                              if (next[item.slotLabel]) delete next[item.slotLabel];
                              else next[item.slotLabel] = { productId: item.product.id, sku: item.sku };
                              return next;
                            })
                          }
                          className="inline-flex items-center gap-1 text-[#191a16]"
                        >
                          {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                          {locked ? "Locked" : "Lock"}
                        </button>
                      </div>
                      <Link href={`/product/${item.product.slug}`} className="flex items-center gap-3">
                        <img src={item.product.image} alt={item.product.imageAlt} className="h-16 w-16 shrink-0 rounded-xl bg-[#fafaf7] object-contain p-1" />
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm font-extrabold">{item.product.title}</p>
                          <p className="text-sm font-extrabold text-[#13724c]">{formatINR(item.pricePaise)}</p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => swapSlot(item.slotLabel, item.product.id)}
                        className="mt-auto min-h-[36px] rounded-xl border border-[#e5e6e1] text-xs font-bold hover:bg-[#f6f6f3]"
                      >
                        Swap item
                      </button>
                    </div>
                  );
                })}
              </div>

              <aside className="h-fit space-y-3 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 lg:sticky lg:top-[132px]">
                <h2 className="text-base font-extrabold">{activeCombo.title}</h2>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#5c5f58]">Items at MRP</span>
                    <span>{formatINR(activeCombo.mrpPaise)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5c5f58]">Selling subtotal</span>
                    <span className="font-bold">{formatINR(activeCombo.subtotalPaise)}</span>
                  </div>
                  {activeCombo.discountPaise > 0 && (
                    <div className="flex justify-between text-[#13724c]">
                      <span>Coupon ({activeCombo.couponCode})</span>
                      <span className="font-bold">−{formatINR(activeCombo.discountPaise)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#5c5f58]">Delivery</span>
                    <span>{activeCombo.shippingPaise ? formatINR(activeCombo.shippingPaise) : "Free"}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#d5d6d0] pt-2.5 text-lg font-extrabold">
                    <span>Total payable</span>
                    <span>{formatINR(activeCombo.totalPaise)}</span>
                  </div>
                  <p className="text-xs font-bold text-[#13724c]">
                    Remaining budget: {formatINR(activeCombo.remainingPaise)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const res = addManyToCart(
                      activeCombo.items.map((i) => ({ productId: i.product.id, sku: i.sku, quantity: 1 }))
                    );
                    if (!res.ok) showToast(res.message);
                  }}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00]"
                >
                  <ShoppingCart className="h-4 w-4" /> Add all to cart
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveCustomKit({
                      title: `${preset.label} (${formatINR(activeCombo.totalPaise)})`,
                      source: "smart_budget",
                      budgetPaise,
                      productIds: activeCombo.items.map((i) => i.product.id),
                      skuByProductId: Object.fromEntries(activeCombo.items.map((i) => [i.product.id, i.sku])),
                    })
                  }
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#191a16] bg-white text-xs font-extrabold"
                >
                  <Bookmark className="h-4 w-4" /> Save kit to account
                </button>
              </aside>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
