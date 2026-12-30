"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Heart,
  Scale,
  Share2,
  ShoppingCart,
  X,
} from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { lookupDeliveryZone } from "@/lib/serviceability";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

export function QuickViewModal({
  product,
  onClose,
}: {
  product: CatalogIndexItem | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const {
    state,
    addToCart,
    startBuyNow,
    toggleSaved,
    toggleCompare,
    getEffectivePrice,
    getEffectiveStock,
    showToast,
  } = useStore();
  const [selectedSku, setSelectedSku] = useState("");

  useEffect(() => {
    if (product) {
      setSelectedSku(
        product.optionName ? "" : product.variants[0]?.sku ?? ""
      );
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, onClose]);

  if (!product) return null;

  const effectivePrice = getEffectivePrice(product);
  const mrp = Math.max(product.mrpPaise, effectivePrice);
  const off = discountPercent(mrp, effectivePrice);
  const selectedVariant =
    product.variants.find((v) => v.sku === selectedSku) ?? null;
  const stock = selectedVariant
    ? getEffectiveStock(product.id, selectedVariant.sku, selectedVariant.stock)
    : 0;
  const saved = state.saved.includes(product.id);
  const zone = lookupDeliveryZone(state.deliveryPin);

  const handleShare = async () => {
    const url = `${window.location.origin}/product/${product.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Product link copied");
    } catch {
      showToast(url);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#5c5f58]">
            Quick view · {product.id}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f6f6f3] hover:bg-[#e5e6e1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-[240px_minmax(0,1fr)]">
          <div className="flex aspect-square items-center justify-center rounded-2xl border border-[#efefec] bg-[#fafaf7] p-3">
            <img
              src={product.image}
              alt={product.imageAlt}
              className="h-full w-full object-contain"
            />
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <p className="text-xs font-bold text-[#5c5f58]">
                {product.category} · {product.brand}
              </p>
              <h2
                id="quick-view-title"
                className="mt-0.5 text-xl font-extrabold leading-snug tracking-tight"
              >
                {product.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-extrabold">
                {formatINR(effectivePrice)}
              </span>
              {mrp > effectivePrice && (
                <s className="text-sm text-[#666962]">{formatINR(mrp)}</s>
              )}
              {off > 0 && (
                <span className="rounded bg-[#eaf6ef] px-2 py-0.5 text-xs font-extrabold text-[#13724c]">
                  {off}% off
                </span>
              )}
            </div>

            <p className="text-xs font-semibold text-[#5c5f58]">
              {zone.serviceable
                ? `Delivery to ${state.deliveryCity} (${state.deliveryPin}): ${zone.zone?.etaDaysMin}–${zone.zone?.etaDaysMax} days (simulated)`
                : zone.message}
            </p>

            {product.optionName && (
              <div>
                <p className="text-xs font-extrabold">
                  Choose {product.optionName}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {product.variants.map((v) => {
                    const stk = getEffectiveStock(product.id, v.sku, v.stock);
                    const active = selectedSku === v.sku;
                    return (
                      <button
                        key={v.sku}
                        type="button"
                        disabled={stk <= 0}
                        aria-pressed={active}
                        onClick={() => setSelectedSku(v.sku)}
                        className={`min-h-[40px] min-w-[46px] rounded-xl border px-3 text-xs font-bold disabled:opacity-40 ${
                          active
                            ? "border-[#191a16] bg-[#191a16] text-white"
                            : "border-[#d5d6d0] bg-white hover:border-[#191a16]"
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-xs font-bold text-[#13724c]">
              {selectedVariant
                ? `${stock} in demo stock`
                : `Select a ${(product.optionName ?? "variant").toLowerCase()} to continue.`}
            </p>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={!selectedVariant || stock <= 0}
                onClick={() => {
                  if (!selectedVariant) return;
                  addToCart(product.id, selectedVariant.sku, 1);
                  onClose();
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#ffda24] text-xs font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-45"
              >
                <ShoppingCart className="h-4 w-4" />
                Add to cart
              </button>
              <button
                type="button"
                disabled={!selectedVariant || stock <= 0}
                onClick={() => {
                  if (!selectedVariant) return;
                  startBuyNow(product.id, selectedVariant.sku, 1);
                  onClose();
                  router.push("/checkout?intent=buy_now");
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#191a16] text-xs font-extrabold text-white disabled:opacity-45"
              >
                Buy now <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#efefec] pt-3 text-xs font-bold">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleSaved(product.id)}
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  <Heart
                    className="h-3.5 w-3.5"
                    fill={saved ? "#d62f45" : "none"}
                    stroke={saved ? "#d62f45" : "currentColor"}
                  />
                  {saved ? "Saved" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleCompare(product)}
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Compare
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
              <Link
                href={`/product/${product.slug}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 underline underline-offset-2"
              >
                Full details <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
