"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Layers, ShoppingCart, TicketPercent, Wallet } from "lucide-react";
import { formatINR, parseRupeesToPaise } from "@/lib/currency";
import { COUPON_RULES, CURATED_KITS, calculateQuote } from "@/lib/pricing";
import type { Department } from "@/lib/types";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

export function OffersClient({
  departments,
  initialKitId,
  allProducts,
}: {
  departments: Department[];
  initialKitId?: string;
  allProducts: CatalogIndexItem[];
}) {
  const router = useRouter();
  const {
    state,
    catalogMap,
    addManyToCart,
    getEffectivePrice,
    getEffectiveStock,
    disabledCouponSet,
    resolvePricedItems,
    setCoupon,
    showToast,
    hydrated,
  } = useStore();

  const cartQuote = useMemo(
    () =>
      calculateQuote(
        resolvePricedItems(state.cart),
        state.coupon,
        disabledCouponSet
      ),
    [resolvePricedItems, state.cart, state.coupon, disabledCouponSet]
  );

  const [selectedKitId, setSelectedKitId] = useState(
    CURATED_KITS.some((k) => k.id === initialKitId)
      ? initialKitId!
      : CURATED_KITS[0]!.id
  );
  const activeKit =
    CURATED_KITS.find((k) => k.id === selectedKitId) ?? CURATED_KITS[0]!;

  const [enabledIds, setEnabledIds] = useState<Record<string, boolean>>({});
  const [selectedSkus, setSelectedSkus] = useState<Record<string, string>>({});
  const [kitWarning, setKitWarning] = useState("");

  // Shop by Budget state
  const [budgetInput, setBudgetInput] = useState("2000");
  const [budgetDept, setBudgetDept] = useState("All");

  const kitLines = useMemo(() => {
    return activeKit.productIds
      .map((id) => catalogMap.get(id))
      .filter((p): p is CatalogIndexItem => Boolean(p))
      .map((p) => {
        const isOn = enabledIds[`${activeKit.id}:${p.id}`] ?? true;
        const chosenSku =
          selectedSkus[`${activeKit.id}:${p.id}`] ?? p.variants[0]?.sku ?? "";
        const variant = p.variants.find((v) => v.sku === chosenSku) ?? p.variants[0];
        const stock = variant ? getEffectiveStock(p.id, variant.sku, variant.stock) : 0;
        return {
          product: p,
          variant,
          stock,
          isOn,
          pricePaise: getEffectivePrice(p),
        };
      });
  }, [activeKit, catalogMap, enabledIds, selectedSkus, getEffectiveStock, getEffectivePrice]);

  const activeKitPriced = kitLines
    .filter((l) => l.isOn && l.variant)
    .map((l) => ({
      category: l.product.category,
      pricePaise: l.pricePaise,
      mrpPaise: Math.max(l.product.mrpPaise, l.pricePaise),
      quantity: 1,
    }));

  const kitQuote = useMemo(() => {
    const base = calculateQuote(activeKitPriced, undefined, disabledCouponSet);
    return base.bestCoupon
      ? calculateQuote(activeKitPriced, base.bestCoupon.code, disabledCouponSet)
      : base;
  }, [activeKitPriced, disabledCouponSet]);

  const handleAddKit = () => {
    const chosen = kitLines.filter((l) => l.isOn && l.variant);
    if (chosen.length === 0) {
      setKitWarning("Select at least one kit piece.");
      return;
    }
    const res = addManyToCart(
      chosen.map((l) => ({
        productId: l.product.id,
        sku: l.variant!.sku,
        quantity: 1,
      }))
    );
    if (!res.ok) {
      setKitWarning(res.message);
      return;
    }
    setKitWarning("");
    router.push("/cart");
  };

  // Budget calculator results
  const budgetPaise = parseRupeesToPaise(budgetInput) ?? 0;
  const budgetMatches = useMemo(() => {
    if (budgetPaise <= 0) return [];
    const pool = allProducts.filter(
      (p) => budgetDept === "All" || p.category === budgetDept
    );
    const fits: {
      product: CatalogIndexItem;
      deliveredPaise: number;
      remainingPaise: number;
      couponRequired: string | null;
      shippingPaise: number;
    }[] = [];

    for (const p of pool) {
      const price = getEffectivePrice(p);
      const baseQuote = calculateQuote(
        [{ category: p.category, pricePaise: price, mrpPaise: Math.max(p.mrpPaise, price), quantity: 1 }],
        undefined,
        disabledCouponSet
      );
      const best = baseQuote.bestCoupon
        ? calculateQuote(
            [{ category: p.category, pricePaise: price, mrpPaise: Math.max(p.mrpPaise, price), quantity: 1 }],
            baseQuote.bestCoupon.code,
            disabledCouponSet
          )
        : baseQuote;

      if (baseQuote.totalPaise <= budgetPaise) {
        fits.push({
          product: p,
          deliveredPaise: baseQuote.totalPaise,
          remainingPaise: budgetPaise - baseQuote.totalPaise,
          couponRequired: null,
          shippingPaise: baseQuote.shippingPaise,
        });
      } else if (best.totalPaise <= budgetPaise && best.couponCode) {
        fits.push({
          product: p,
          deliveredPaise: best.totalPaise,
          remainingPaise: budgetPaise - best.totalPaise,
          couponRequired: best.couponCode,
          shippingPaise: best.shippingPaise,
        });
      }
    }
    fits.sort((a, b) => b.deliveredPaise - a.deliveredPaise);
    return fits.slice(0, 12);
  }, [budgetPaise, budgetDept, allProducts, getEffectivePrice, disabledCouponSet]);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Offers, Kits &amp; Budget Shopping</h1>
        <p className="mt-1 text-sm text-[#5c5f58]">
          One coupon per order. Free standard delivery from ₹499 before coupons. Empty checkout is blocked.
        </p>
      </div>

      {/* Coupons */}
      <section aria-labelledby="coupons-heading">
        <div className="flex items-center gap-2">
          <TicketPercent className="h-5 w-5 text-[#13724c]" />
          <h2 id="coupons-heading" className="text-xl font-extrabold">
            Active coupons
          </h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {COUPON_RULES.map((rule) => {
            const paused = state.disabledCoupons.includes(rule.code);
            const offer = cartQuote.evaluations.find(
              (item) => item.code === rule.code
            );
            const applied = cartQuote.couponCode === rule.code;
            const isBest =
              cartQuote.bestCoupon?.code === rule.code && !applied;
            return (
              <div
                key={rule.code}
                id={`coupon-${rule.code}`}
                className="flex scroll-mt-64 flex-col rounded-2xl border border-[#e5e6e1] bg-white p-5 target:ring-2 target:ring-[#e5b600] lg:scroll-mt-40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-[#fff9dd] px-3 py-1 text-sm font-extrabold tracking-wide text-[#191a16]">
                    {rule.code}
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      paused
                        ? "text-[#9c3036]"
                        : applied
                          ? "text-[#13724c]"
                          : "text-[#13724c]"
                    }`}
                  >
                    {paused
                      ? "Paused"
                      : applied
                        ? "Applied"
                        : isBest
                          ? "Best offer"
                          : "Active"}
                  </span>
                </div>
                <p className="mt-3 text-sm font-bold text-[#191a16]">
                  {rule.label}
                </p>
                <p className="mt-1 flex-1 text-xs text-[#5c5f58]">
                  {rule.description}{" "}
                  {rule.scopedDepartment
                    ? `Eligible: ${rule.scopedDepartment}.`
                    : "Eligible: All departments."}
                </p>
                {hydrated && offer && (
                  <>
                    <p aria-live="polite" className="mt-3 text-xs font-semibold">
                      {applied
                        ? `You save ${formatINR(offer.discountPaise)} in your cart.`
                        : offer.reason}
                    </p>
                    {offer.eligible && (
                      <button
                        type="button"
                        className="mt-3 min-h-11 rounded-xl bg-[#ffda24] px-3 text-sm font-extrabold hover:bg-[#ffce00]"
                        onClick={() => {
                          setCoupon(applied ? "" : rule.code);
                          showToast(
                            applied
                              ? "Coupon removed"
                              : `${rule.code} applied to cart`
                          );
                        }}
                      >
                        {applied
                          ? `Remove ${rule.code}`
                          : cartQuote.couponCode
                            ? `Replace ${cartQuote.couponCode} with ${rule.code}`
                            : `Apply ${rule.code}`}
                      </button>
                    )}
                    {applied && (
                      <Link
                        href="/cart"
                        className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-bold hover:underline"
                      >
                        View cart · {formatINR(cartQuote.totalPaise)}{" "}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </>
                )}
                <Link
                  href={
                    rule.scopedDepartment
                      ? `/category/${departments.find((d) => d.key === rule.scopedDepartment)?.slug ?? ""}`
                      : "/search"
                  }
                  className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold underline underline-offset-4"
                >
                  Shop eligible items <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Build a Kit */}
      <section id="kits" aria-labelledby="kits-builder-heading" className="scroll-mt-32 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5" />
          <h2 id="kits-builder-heading" className="text-xl font-extrabold sm:text-2xl">
            Build a kit
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#5c5f58] sm:text-sm">
          Pick one of the three curated bundles built from verified demo SKUs. Toggle pieces off or
          adjust variants before adding atomically to your cart.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {CURATED_KITS.map((kit) => (
            <button
              key={kit.id}
              type="button"
              onClick={() => {
                setSelectedKitId(kit.id);
                setKitWarning("");
              }}
              className={`min-h-[42px] rounded-xl border px-4 text-xs font-extrabold ${
                selectedKitId === kit.id
                  ? "border-[#191a16] bg-[#191a16] text-white"
                  : "border-[#d5d6d0] bg-white hover:border-[#191a16]"
              }`}
            >
              {kit.name}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
          <div className="space-y-3">
            {kitLines.map(({ product, variant, stock, isOn, pricePaise }) => (
              <div
                key={product.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-3.5"
              >
                <input
                  type="checkbox"
                  checked={isOn}
                  aria-label={`Include ${product.title}`}
                  onChange={(e) =>
                    setEnabledIds((prev) => ({
                      ...prev,
                      [`${activeKit.id}:${product.id}`]: e.target.checked,
                    }))
                  }
                  className="h-5 w-5 shrink-0 accent-[#191a16]"
                />
                <img
                  src={product.image}
                  alt={product.imageAlt}
                  className="h-16 w-16 shrink-0 rounded-xl bg-[#f6f6f3] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/product/${product.slug}`}
                    className="block truncate text-sm font-extrabold hover:underline"
                  >
                    {product.title}
                  </Link>
                  <p className="text-xs text-[#5c5f58]">
                    {product.id} · {product.category} · {stock} in stock
                  </p>
                  {product.variants.length > 1 && variant && (
                    <select
                      aria-label={`Variant for ${product.title}`}
                      value={variant.sku}
                      onChange={(e) =>
                        setSelectedSkus((prev) => ({
                          ...prev,
                          [`${activeKit.id}:${product.id}`]: e.target.value,
                        }))
                      }
                      className="mt-1.5 rounded-lg border border-[#d5d6d0] px-2 py-1 text-xs font-bold"
                    >
                      {product.variants.map((v) => (
                        <option key={v.sku} value={v.sku}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <span className="whitespace-nowrap text-sm font-extrabold">
                  {formatINR(pricePaise)}
                </span>
              </div>
            ))}
            {kitWarning && (
              <p role="alert" className="text-xs font-bold text-[#9c3036]">
                {kitWarning}
              </p>
            )}
          </div>

          <div className="h-fit rounded-2xl border border-[#e5e6e1] bg-white p-5">
            <h3 className="text-base font-extrabold">{activeKit.name} estimate</h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#5c5f58]">Subtotal</span>
                <span className="font-bold">{formatINR(kitQuote.subtotalPaise)}</span>
              </div>
              {kitQuote.discountPaise > 0 && (
                <div className="flex justify-between text-[#13724c]">
                  <span>Best coupon ({kitQuote.couponCode})</span>
                  <span className="font-bold">−{formatINR(kitQuote.discountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#5c5f58]">Delivery</span>
                <span className="font-bold">
                  {kitQuote.shippingPaise ? formatINR(kitQuote.shippingPaise) : "Free"}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#e5e6e1] pt-2.5 text-base font-extrabold">
                <span>Estimated total</span>
                <span>{formatINR(kitQuote.totalPaise)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddKit}
              className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00]"
            >
              <ShoppingCart className="h-4 w-4" />
              Add selected items to cart
            </button>
          </div>
        </div>
      </section>

      {/* Shop by Budget */}
      <section id="budget" aria-labelledby="budget-heading" className="scroll-mt-32 rounded-3xl border border-[#e5e6e1] bg-white p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5" />
          <h2 id="budget-heading" className="text-xl font-extrabold sm:text-2xl">
            Shop by budget
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#5c5f58] sm:text-sm">
          Enter a rupee limit to calculate exact delivered prices (including ₹49 delivery under
          ₹499 and eligible coupons).
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <label className="flex min-w-[160px] flex-1 flex-col gap-1 text-xs font-bold">
            Max delivered budget (₹)
            <input
              type="number"
              min={100}
              max={200000}
              step={50}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="h-11 rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-bold"
            />
          </label>
          <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-xs font-bold">
            Department
            <select
              value={budgetDept}
              onChange={(e) => setBudgetDept(e.target.value)}
              className="h-11 rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm font-bold"
            >
              <option value="All">All 21 departments</option>
              {departments.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.display}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {budgetMatches.map(
            ({ product, deliveredPaise, remainingPaise, couponRequired, shippingPaise }) => (
              <Link
                key={product.id}
                href={`/product/${product.slug}`}
                className="flex gap-3 rounded-2xl border border-[#efefec] bg-[#fafaf7] p-3 hover:border-[#191a16]"
              >
                <img
                  src={product.image}
                  alt={product.imageAlt}
                  loading="lazy"
                  className="h-20 w-20 shrink-0 rounded-xl bg-white object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#5c5f58]">
                    {product.category} · {product.id}
                  </p>
                  <p className="line-clamp-2 text-sm font-extrabold leading-snug">
                    {product.title}
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-[#191a16]">
                    {formatINR(deliveredPaise)} delivered
                  </p>
                  <p className="text-[11px] font-semibold text-[#13724c]">
                    {remainingPaise === 0
                      ? "Exact match"
                      : `${formatINR(remainingPaise)} left in budget`}
                    {shippingPaise ? " (incl. ₹49 shipping)" : " (free shipping)"}
                  </p>
                  {couponRequired && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#fff9dd] px-1.5 py-0.5 text-[10.5px] font-bold text-[#5a460b]">
                      <Check className="h-3 w-3" />
                      Requires {couponRequired}
                    </span>
                  )}
                </div>
              </Link>
            )
          )}
        </div>
        {budgetMatches.length === 0 && (
          <p className="mt-4 text-sm font-semibold text-[#5c5f58]">
            No items fit within {formatINR(budgetPaise)} in this department. Try raising the budget.
          </p>
        )}
      </section>
    </div>
  );
}
