"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Check, Plus, Sparkles, Truck } from "lucide-react";
import { formatINR } from "@/lib/currency";
import {
  FREE_SHIPPING_THRESHOLD_PAISE,
  isSensitiveProduct,
} from "@/lib/pricing";
import type { PriceQuote } from "@/lib/types";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

interface Goal {
  id: string;
  label: string;
  targetPaise: number;
  currentPaise: number;
  shortfallPaise: number;
  reward: string;
  deptFilter: string | null;
}

/**
 * Live visual progress meter showing exact distance to Free Delivery and coupons,
 * plus an optional real cheapest catalogue top-up suggestion (never added automatically).
 */
export function CouponUnlockMeter({ quote }: { quote: PriceQuote }) {
  const { catalogMap, state, addToCart, getEffectivePrice, getEffectiveStock, isArchived } =
    useStore();

  const goals = useMemo<Goal[]>(() => {
    const out: Goal[] = [
      {
        id: "shipping",
        label: "Free delivery",
        targetPaise: FREE_SHIPPING_THRESHOLD_PAISE,
        currentPaise: quote.subtotalPaise,
        shortfallPaise: Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - quote.subtotalPaise),
        reward: "₹49 saved",
        deptFilter: null,
      },
      {
        id: "DALTON10",
        label: "DALTON10",
        targetPaise: 99900,
        currentPaise: quote.subtotalPaise,
        shortfallPaise: Math.max(0, 99900 - quote.subtotalPaise),
        reward: "10% off (max ₹300)",
        deptFilter: null,
      },
    ];
    if (quote.sportsSubtotalPaise > 0) {
      out.push({
        id: "PLAY150",
        label: "PLAY150 (Sports)",
        targetPaise: 149900,
        currentPaise: quote.sportsSubtotalPaise,
        shortfallPaise: Math.max(0, 149900 - quote.sportsSubtotalPaise),
        reward: "₹150 off",
        deptFilter: "Sports",
      });
    }
    if (quote.computersSubtotalPaise > 0) {
      out.push({
        id: "WORK500",
        label: "WORK500 (Computers)",
        targetPaise: 999900,
        currentPaise: quote.computersSubtotalPaise,
        shortfallPaise: Math.max(0, 999900 - quote.computersSubtotalPaise),
        reward: "₹500 off",
        deptFilter: "Computers",
      });
    }
    return out;
  }, [quote]);

  const nextGoal = goals.find((g) => g.shortfallPaise > 0) ?? null;

  // Find the cheapest real in-stock non-sensitive single-SKU item covering the shortfall
  const filler = useMemo<{ product: CatalogIndexItem; price: number } | null>(() => {
    if (!nextGoal) return null;
    const inCartIds = new Set(state.cart.map((l) => l.productId));
    let best: { product: CatalogIndexItem; price: number } | null = null;
    for (const p of catalogMap.values()) {
      if (inCartIds.has(p.id) || isArchived(p.id)) continue;
      if (isSensitiveProduct(p)) continue;
      if (nextGoal.deptFilter && p.category !== nextGoal.deptFilter) continue;
      if (p.optionName || p.variants.length !== 1) continue;
      const v = p.variants[0];
      if (!v || getEffectiveStock(p.id, v.sku, v.stock) <= 0) continue;
      const price = getEffectivePrice(p);
      if (price < nextGoal.shortfallPaise) continue;
      if (!best || price < best.price) {
        best = { product: p, price };
      }
    }
    return best;
  }, [nextGoal, catalogMap, state.cart, getEffectivePrice, getEffectiveStock, isArchived]);

  return (
    <div className="dalton-surface-soft space-y-3 rounded-2xl border border-[#e5e6e1] bg-[#fffdf0] p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#191a16]">
        <span className="inline-flex items-center gap-1.5">
          {nextGoal ? (
            <Sparkles className="h-4 w-4 text-[#b38c00]" />
          ) : (
            <Truck className="h-4 w-4 text-[#13724c]" />
          )}
          Savings &amp; delivery radar
        </span>
        {!nextGoal && (
          <span className="inline-flex items-center gap-1 text-[11px] text-[#13724c]">
            <Check className="h-3.5 w-3.5" /> All goals unlocked
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {goals.map((g) => {
          const pct = Math.min(100, Math.round((g.currentPaise / g.targetPaise) * 100));
          const done = g.shortfallPaise === 0;
          return (
            <div key={g.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11.5px]">
                <span className="font-bold text-[#191a16]">
                  {g.label}{" "}
                  <span className="font-semibold text-[#5c5f58]">· {g.reward}</span>
                </span>
                <span
                  className={`whitespace-nowrap font-extrabold ${
                    done ? "text-[#13724c]" : "text-[#5a460b]"
                  }`}
                >
                  {done ? "Unlocked" : `${formatINR(g.shortfallPaise)} away`}
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${g.label} progress`}
                className="h-2 w-full overflow-hidden rounded-full bg-[#e8e5d0]"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    done ? "bg-[#13724c]" : "bg-[#ffda24]"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {nextGoal && filler && (() => {
        const projectedSubtotal = quote.subtotalPaise + filler.price;
        const projectedShipping = projectedSubtotal >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : 4900;
        let projectedDiscount = quote.discountPaise;
        if (nextGoal.id === "DALTON10") {
          projectedDiscount = Math.max(projectedDiscount, Math.min(30000, Math.floor(projectedSubtotal * 0.1)));
        } else if (nextGoal.id === "PLAY150") {
          projectedDiscount = Math.max(projectedDiscount, 15000);
        } else if (nextGoal.id === "WORK500") {
          projectedDiscount = Math.max(projectedDiscount, 50000);
        }
        const projectedTotal = projectedSubtotal - projectedDiscount + projectedShipping;
        const netDelta = projectedTotal - quote.totalPaise;
        return (
          <div className="space-y-1.5 rounded-xl border border-[#e5cf5f] bg-white p-2.5">
            <div className="flex items-center gap-2.5">
              <img
                src={filler.product.image}
                alt={filler.product.imageAlt}
                className="h-11 w-11 shrink-0 rounded-lg bg-[#f6f6f3] object-contain p-0.5"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] font-bold text-[#5a460b]">
                  Top-up to unlock {nextGoal.label}:
                </p>
                <Link
                  href={`/product/${filler.product.slug}`}
                  className="block truncate text-xs font-extrabold text-[#191a16] hover:underline"
                >
                  {filler.product.title} · {formatINR(filler.price)}
                </Link>
              </div>
              <button
                type="button"
                onClick={() => {
                  const sku = filler.product.variants[0]?.sku;
                  if (sku) addToCart(filler.product.id, sku, 1);
                }}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[#ffda24] px-2.5 text-[11px] font-extrabold text-[#191a16] hover:bg-[#ffce00]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
            <p className="text-[10.5px] font-semibold text-[#5c5f58]">
              {netDelta <= 0 ? (
                <span className="text-[#13724c]">
                  Net saving: your final total drops by {formatINR(Math.abs(netDelta))} (to {formatINR(projectedTotal)})!
                </span>
              ) : (
                <span>
                  Adds {formatINR(filler.price)} item → final payable becomes {formatINR(projectedTotal)} ({formatINR(netDelta)} more total than current bag).
                </span>
              )}
            </p>
          </div>
        );
      })()}
    </div>
  );
}
