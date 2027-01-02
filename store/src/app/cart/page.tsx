"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Award,
  Bookmark,
  Minus,
  Plus,
  Share2,
  ShoppingCart,
  TicketPercent,
  Trash2,
} from "lucide-react";
import { formatINR } from "@/lib/currency";
import { MAX_QTY_PER_SKU, calculateQuote } from "@/lib/pricing";
import { MAX_REDEEM_RATIO, POINT_DEMO_VALUE_PAISE, summarizeRewards } from "@/lib/rewards";
import { useStore } from "@/components/StoreProvider";
import { CouponUnlockMeter } from "@/components/CouponUnlockMeter";

function CartPageInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const {
    hydrated,
    state,
    catalogMap,
    resolvePricedItems,
    disabledCouponSet,
    updateCartQty,
    changeCartVariant,
    removeFromCart,
    saveCartLineForLater,
    setCoupon,
    toggleCartSkuSelected,
    setAllCartSkusSelected,
    setApplyRewardsInCart,
    addManyToCart,
    showToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [importDismissed, setImportDismissed] = useState(false);

  const importParam = sp.get("import") ?? "";
  const sharedCartLines = useMemo(() => {
    if (!importParam || importDismissed) return [];
    const out: { productId: string; sku: string; quantity: number }[] = [];
    for (const part of importParam.split(",").slice(0, 20)) {
      const [skuRaw, qtyRaw] = part.split(":");
      const sku = (skuRaw ?? "").trim();
      const qty = Math.max(1, Math.min(MAX_QTY_PER_SKU, Math.floor(Number(qtyRaw) || 1)));
      if (!sku) continue;
      const found = [...catalogMap.values()].find((p) => p.variants.some((v) => v.sku === sku));
      if (found) out.push({ productId: found.id, sku, quantity: qty });
    }
    return out;
  }, [importParam, importDismissed, catalogMap]);

  const rewards = useMemo(() => summarizeRewards(state.rewardLedger), [state.rewardLedger]);

  const items = useMemo(
    () => resolvePricedItems(state.cart),
    [resolvePricedItems, state.cart]
  );
  const deselectedSet = useMemo(
    () => new Set(state.deselectedCartSkus),
    [state.deselectedCartSkus]
  );
  const selectedItems = useMemo(
    () => items.filter((i) => !deselectedSet.has(i.sku)),
    [items, deselectedSet]
  );
  const quote = useMemo(
    () => calculateQuote(selectedItems, state.coupon, disabledCouponSet),
    [selectedItems, state.coupon, disabledCouponSet]
  );

  const postCouponSubtotalPaise = Math.max(0, quote.subtotalPaise - quote.discountPaise);
  const maxRewardDiscountPaise = Math.floor(postCouponSubtotalPaise * MAX_REDEEM_RATIO);
  const maxRedeemablePts = Math.min(
    rewards.pointsBalance,
    Math.floor(maxRewardDiscountPaise / POINT_DEMO_VALUE_PAISE)
  );
  const appliedRewardDiscountPaise =
    state.applyRewardsInCart && maxRedeemablePts > 0
      ? maxRedeemablePts * POINT_DEMO_VALUE_PAISE
      : 0;
  const finalPayablePaise = Math.max(0, quote.totalPaise - appliedRewardDiscountPaise);

  const handleShareCart = async () => {
    const encoded = state.cart.map((l) => `${l.sku}:${l.quantity}`).join(",");
    const url = `${window.location.origin}/cart?import=${encodeURIComponent(encoded)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Shareable cart link copied to clipboard");
    } catch {
      showToast("Copy blocked — share the URL manually");
    }
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const test = calculateQuote(items, code, disabledCouponSet);
    if (!test.discountPaise) {
      const evalMatch = test.evaluations.find((ev) => ev.code === code);
      setCouponError(
        evalMatch?.reason ?? "That code is not valid. Check available offers below."
      );
      return;
    }
    setCouponError("");
    setCoupon(code, false);
    setCouponInput("");
  };

  if (!hydrated) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">Your cart</h1>
        <div className="h-40 animate-pulse rounded-2xl bg-[#f6f6f3]" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
        <ShoppingCart className="mx-auto h-10 w-10 text-[#5c5f58]" />
        <h1 className="mt-3 text-2xl font-extrabold">Your cart is empty</h1>
        <p className="mt-2 text-sm text-[#5c5f58]">
          Empty checkout is blocked. Add something from our 1,050 verified demo products or try
          an editable kit.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold text-[#191a16]"
          >
            Explore products
          </Link>
          <Link
            href="/offers#kits"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[#191a16] bg-white px-5 text-sm font-extrabold"
          >
            Build a kit
          </Link>
        </div>
      </div>
    );
  }

  const showBetterRecommendation =
    quote.bestCoupon &&
    quote.bestCoupon.discountPaise > quote.discountPaise;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Your cart ({items.reduce((s, i) => s + i.quantity, 0)}{" "}
            {items.reduce((s, i) => s + i.quantity, 0) === 1 ? "item" : "items"})
          </h1>
          {quote.freeShippingShortfallPaise > 0 ? (
            <p className="mt-1.5 inline-block rounded-xl bg-[#fff9dd] px-3 py-1.5 text-xs font-bold text-[#5a460b]">
              Add {formatINR(quote.freeShippingShortfallPaise)} more before coupons for free
              standard delivery (₹49 saved).
            </p>
          ) : (
            <p className="mt-1 text-xs font-bold text-[#13724c]">
              Free standard delivery unlocked (subtotal ₹499+ before coupons).
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleShareCart()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3.5 text-xs font-extrabold hover:bg-[#f6f6f3]"
        >
          <Share2 className="h-4 w-4" /> Share cart link
        </button>
      </div>

      {sharedCartLines.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5cf5f] bg-[#fff9dd] p-4 text-xs">
          <span className="font-bold text-[#4e3e08]">
            Shared bag detected: <strong>{sharedCartLines.length}</strong> valid item line(s). Merge into your bag?
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const res = addManyToCart(sharedCartLines);
                if (!res.ok) showToast(res.message);
                setImportDismissed(true);
              }}
              className="rounded-xl bg-[#191a16] px-3.5 py-2 font-extrabold text-[#ffda24]"
            >
              Merge items
            </button>
            <button
              type="button"
              onClick={() => setImportDismissed(true)}
              className="rounded-xl border border-[#d5d6d0] bg-white px-3 py-2 font-bold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Two-column layout on laptop/desktop with sticky order summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_370px]">
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#efefec] bg-[#fafaf7] px-3.5 py-2 text-xs font-bold">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={selectedItems.length === items.length && items.length > 0}
                onChange={(e) => setAllCartSkusSelected(e.target.checked)}
                className="h-4 w-4 accent-[#191a16]"
              />
              <span>
                Selected {selectedItems.length} of {items.length} line(s) for checkout
              </span>
            </label>
          </div>
          {items.map((item) => {
            const fullProduct = catalogMap.get(item.productId);
            const maxQty = Math.min(item.stock, MAX_QTY_PER_SKU);
            const checked = !deselectedSet.has(item.sku);
            return (
              <div
                key={item.sku}
                className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 sm:flex-row ${
                  checked ? "border-[#e5e6e1]" : "border-[#efefec] opacity-70"
                }`}
              >
                <div className="flex shrink-0 items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCartSkuSelected(item.sku)}
                    aria-label={`Select ${item.title} for checkout`}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#191a16]"
                  />
                  <Link
                    href={`/product/${fullProduct?.slug ?? item.productId}`}
                    className="shrink-0"
                  >
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      className="h-24 w-24 rounded-xl border border-[#efefec] bg-[#fafaf7] object-contain p-1.5"
                    />
                  </Link>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#5c5f58]">
                        {item.category} · {item.productId}
                      </p>
                      <Link
                        href={`/product/${fullProduct?.slug ?? item.productId}`}
                        className="text-sm font-extrabold hover:underline sm:text-[15px]"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-[#5c5f58]">
                        {formatINR(item.pricePaise)} each
                        {item.mrpPaise > item.pricePaise && (
                          <s className="ml-1.5">{formatINR(item.mrpPaise)}</s>
                        )}
                      </p>
                    </div>
                    <span
                      data-testid={`line-total-${item.sku}`}
                      className="whitespace-nowrap text-base font-extrabold"
                    >
                      {formatINR(item.pricePaise * item.quantity)}
                    </span>
                  </div>

                  {/* Variant selector inline */}
                  {fullProduct && fullProduct.optionName && fullProduct.variants.length > 1 && (
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <span className="text-[#5c5f58]">{fullProduct.optionName}:</span>
                      <select
                        value={item.sku}
                        aria-label={`Change ${fullProduct.optionName.toLowerCase()} for ${item.title}`}
                        onChange={(e) =>
                          changeCartVariant(item.sku, e.target.value, item.productId)
                        }
                        className="rounded-lg border border-[#d5d6d0] bg-white px-2.5 py-1.5 text-xs font-bold"
                      >
                        {fullProduct.variants.map((v) => (
                          <option key={v.sku} value={v.sku}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="inline-flex items-center rounded-xl border border-[#d5d6d0]">
                      <button
                        type="button"
                        disabled={item.quantity <= 1}
                        onClick={() => updateCartQty(item.sku, item.quantity - 1)}
                        aria-label={`Decrease quantity of ${item.title}`}
                        className="flex h-10 w-10 items-center justify-center disabled:opacity-35"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span
                        data-testid={`line-qty-${item.sku}`}
                        className="min-w-[2rem] text-center text-sm font-extrabold"
                      >
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= maxQty}
                        onClick={() => updateCartQty(item.sku, item.quantity + 1)}
                        aria-label={`Increase quantity of ${item.title}`}
                        className="flex h-10 w-10 items-center justify-center disabled:opacity-35"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => saveCartLineForLater(item.sku, item.productId)}
                        className="inline-flex min-h-[38px] items-center gap-1 text-[#5c5f58] hover:text-[#191a16]"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        Save for later
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.sku)}
                        className="inline-flex min-h-[38px] items-center gap-1 text-[#9c3036] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky Order & Coupon Summary */}
        <aside className="h-fit space-y-4 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 lg:sticky lg:top-[132px]">
          <CouponUnlockMeter quote={quote} />

          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <TicketPercent className="h-5 w-5 text-[#13724c]" />
            Coupons &amp; best offer
          </h2>

          {quote.couponCode ? (
            <div className="flex items-center justify-between rounded-xl border border-[#13724c]/30 bg-[#eaf6ef] px-3.5 py-2.5 text-xs font-bold text-[#13724c]">
              <span>
                {quote.couponCode} applied (−{formatINR(quote.discountPaise)})
              </span>
              <button
                type="button"
                onClick={() => setCoupon("", false)}
                className="underline"
              >
                Remove
              </button>
            </div>
          ) : (
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Enter code (e.g. DALTON10)"
                aria-label="Coupon code"
                className="h-11 min-w-0 flex-1 rounded-xl border border-[#d5d6d0] bg-white px-3 text-xs font-bold uppercase placeholder:normal-case"
              />
              <button
                type="submit"
                className="h-11 shrink-0 rounded-xl bg-[#191a16] px-4 text-xs font-extrabold text-white"
              >
                Apply
              </button>
            </form>
          )}

          {couponError && (
            <p role="alert" className="text-xs font-bold text-[#9c3036]">
              {couponError}
            </p>
          )}

          {showBetterRecommendation && quote.bestCoupon && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e5cf5f] bg-[#fff9dd] px-3 py-2.5 text-xs">
              <span className="font-bold text-[#4e3e08]">
                Save {formatINR(quote.bestCoupon.discountPaise - quote.discountPaise)}{" "}
                {quote.couponCode ? "more " : ""}with {quote.bestCoupon.code}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCouponError("");
                  setCoupon(quote.bestCoupon!.code, false);
                }}
                className="shrink-0 rounded-lg bg-[#ffda24] px-3 py-1.5 font-extrabold text-[#191a16]"
              >
                Apply best
              </button>
            </div>
          )}

          {/* Transparent evaluation of every coupon */}
          <div className="space-y-1.5 text-xs">
            {quote.evaluations.map((ev) => (
              <div
                key={ev.code}
                className="flex items-start justify-between gap-2 rounded-xl border border-[#e5e6e1] bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-extrabold text-[#191a16]">{ev.code}</p>
                  <p
                    className={
                      ev.eligible ? "text-[#13724c] font-semibold" : "text-[#5c5f58]"
                    }
                  >
                    {ev.reason}
                  </p>
                </div>
                {ev.eligible && quote.couponCode !== ev.code && (
                  <button
                    type="button"
                    onClick={() => {
                      setCouponError("");
                      setCoupon(ev.code, false);
                    }}
                    className="shrink-0 font-extrabold text-[#191a16] underline"
                  >
                    Apply
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Bill Breakdown */}
          <div className="space-y-2 border-t border-[#e5e6e1] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Items at MRP</span>
              <span>{formatINR(quote.mrpPaise)}</span>
            </div>
            <div className="flex justify-between text-[#13724c]">
              <span>Product savings</span>
              <span className="font-bold">−{formatINR(quote.itemSavingsPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Selling subtotal</span>
              <span data-testid="cart-subtotal" className="font-bold">
                {formatINR(quote.subtotalPaise)}
              </span>
            </div>
            {quote.discountPaise > 0 && (
              <div className="flex justify-between text-[#13724c]">
                <span>Coupon ({quote.couponCode})</span>
                <span data-testid="cart-discount" className="font-bold">
                  −{formatINR(quote.discountPaise)}
                </span>
              </div>
            )}
            {rewards.pointsBalance > 0 && (
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#e5cf5f] bg-[#fffdf0] px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#4e3e08]">
                  <Award className="h-3.5 w-3.5" />
                  Apply {maxRedeemablePts} Rewards pts (preview)
                </span>
                <input
                  type="checkbox"
                  checked={state.applyRewardsInCart}
                  onChange={(e) => setApplyRewardsInCart(e.target.checked)}
                  className="h-4 w-4 accent-[#191a16]"
                />
              </label>
            )}
            {appliedRewardDiscountPaise > 0 && (
              <div className="flex justify-between text-[#13724c]">
                <span>DALTON Rewards (demo)</span>
                <span className="font-bold">−{formatINR(appliedRewardDiscountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Standard delivery</span>
              <span className="font-bold">
                {quote.shippingPaise ? formatINR(quote.shippingPaise) : "Free"}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#d8d9d2] pt-3 text-lg font-extrabold">
              <span>Total payable</span>
              <span data-testid="cart-total">{formatINR(finalPayablePaise)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={selectedItems.length === 0}
            onClick={() => router.push("/checkout")}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-45"
          >
            Checkout ({selectedItems.length}) · {formatINR(finalPayablePaise)}
            <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-center text-[11px] text-[#5c5f58]">
            Demo checkout • No real money or card details accepted.
          </p>
        </aside>
      </div>
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-[#f6f6f3]" />}>
      <CartPageInner />
    </Suspense>
  );
}
