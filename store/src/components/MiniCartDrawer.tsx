"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { MAX_QTY_PER_SKU, calculateQuote } from "@/lib/pricing";
import { CouponUnlockMeter } from "./CouponUnlockMeter";
import { useStore } from "./StoreProvider";

export function MiniCartDrawer() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const {
    state,
    catalogMap,
    resolvePricedItems,
    disabledCouponSet,
    updateCartQty,
    removeFromCart,
    setCoupon,
  } = useStore();

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("dalton:open-mini-cart", onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("dalton:open-mini-cart", onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items = useMemo(
    () => resolvePricedItems(state.cart),
    [resolvePricedItems, state.cart]
  );
  const quote = useMemo(
    () => calculateQuote(items, state.coupon, disabledCouponSet),
    [items, state.coupon, disabledCouponSet]
  );

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[65] flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Quick bag drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="dalton-surface flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5e6e1] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" />
            <h2 className="text-base font-extrabold">
              Quick bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close quick bag"
            className="grid h-9 w-9 place-items-center rounded-full bg-[#f6f6f3] text-[#191a16]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {items.length === 0 ? (
            <div className="rounded-2xl bg-[#fafaf7] p-8 text-center">
              <ShoppingBag className="mx-auto h-9 w-9 text-[#5c5f58]" />
              <p className="mt-2 text-sm font-extrabold">Your bag is empty</p>
              <p className="mt-1 text-xs text-[#5c5f58]">
                Add any product to unlock coupons &amp; free delivery.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push("/search");
                }}
                className="mt-4 min-h-[42px] rounded-xl bg-[#ffda24] px-5 text-xs font-extrabold text-[#191a16]"
              >
                Explore 1,050 products
              </button>
            </div>
          ) : (
            <>
              <CouponUnlockMeter quote={quote} />

              <div className="space-y-2.5">
                {items.map((item) => {
                  const full = catalogMap.get(item.productId);
                  const maxQty = Math.min(item.stock, MAX_QTY_PER_SKU);
                  return (
                    <div
                      key={item.sku}
                      className="flex items-center gap-3 rounded-2xl border border-[#efefec] bg-white p-2.5"
                    >
                      <Link
                        href={`/product/${full?.slug ?? item.productId}`}
                        onClick={() => setOpen(false)}
                        className="shrink-0"
                      >
                        <img
                          src={item.image}
                          alt={item.imageAlt}
                          className="h-16 w-16 rounded-xl bg-[#fafaf7] object-contain p-1"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/product/${full?.slug ?? item.productId}`}
                          onClick={() => setOpen(false)}
                          className="line-clamp-1 text-xs font-extrabold hover:underline"
                        >
                          {item.title}
                        </Link>
                        <p className="text-[11px] text-[#5c5f58]">
                          {item.variantLabel} · {formatINR(item.pricePaise)}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-lg border border-[#d5d6d0]">
                            <button
                              type="button"
                              disabled={item.quantity <= 1}
                              onClick={() => updateCartQty(item.sku, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.title}`}
                              className="grid h-7 w-7 place-items-center disabled:opacity-35"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[1.5rem] text-center text-xs font-extrabold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.quantity >= maxQty}
                              onClick={() => updateCartQty(item.sku, item.quantity + 1)}
                              aria-label={`Increase quantity of ${item.title}`}
                              className="grid h-7 w-7 place-items-center disabled:opacity-35"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.sku)}
                            aria-label={`Remove ${item.title}`}
                            className="p-1 text-[#9c3036]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold">
                        {formatINR(item.pricePaise * item.quantity)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-2.5 border-t border-[#e5e6e1] bg-[#fafaf7] p-4">
            {quote.bestCoupon && quote.bestCoupon.discountPaise > quote.discountPaise && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#fff9dd] px-3 py-2 text-xs">
                <span className="font-bold text-[#4e3e08]">
                  Best offer: {quote.bestCoupon.code} (−{formatINR(quote.bestCoupon.discountPaise)})
                </span>
                <button
                  type="button"
                  onClick={() => setCoupon(quote.bestCoupon!.code, false)}
                  className="rounded-lg bg-[#ffda24] px-2.5 py-1 font-extrabold text-[#191a16]"
                >
                  Apply
                </button>
              </div>
            )}
            <div className="flex items-center justify-between text-sm font-extrabold">
              <span>Estimated total</span>
              <span>{formatINR(quote.totalPaise)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/cart"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#191a16] bg-white text-xs font-extrabold"
              >
                Full cart
              </Link>
              <Link
                href="/checkout"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#ffda24] text-xs font-extrabold text-[#191a16]"
              >
                Checkout <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
