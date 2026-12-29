"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, X, ArrowRight } from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { useStore } from "./StoreProvider";

export function VariantModal() {
  const router = useRouter();
  const {
    variantModalProduct,
    closeVariantModal,
    addToCart,
    startBuyNow,
    getEffectivePrice,
    getEffectiveStock,
  } = useStore();
  const [selectedSku, setSelectedSku] = useState<string>("");

  useEffect(() => {
    if (variantModalProduct) {
      setSelectedSku(
        variantModalProduct.optionName ? "" : variantModalProduct.variants[0]?.sku ?? ""
      );
    }
  }, [variantModalProduct]);

  useEffect(() => {
    if (!variantModalProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeVariantModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variantModalProduct, closeVariantModal]);

  if (!variantModalProduct) return null;

  const p = variantModalProduct;
  const effectivePrice = getEffectivePrice(p);
  const mrp = Math.max(p.mrpPaise, effectivePrice);
  const off = discountPercent(mrp, effectivePrice);
  const selectedVariant = p.variants.find((v) => v.sku === selectedSku) ?? null;
  const selectedStock = selectedVariant
    ? getEffectiveStock(p.id, selectedVariant.sku, selectedVariant.stock)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="variant-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeVariantModal();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 gap-3">
            <img
              src={p.image}
              alt={p.imageAlt}
              className="h-20 w-20 shrink-0 rounded-xl border border-[#efefec] bg-[#f6f6f3] object-contain p-1.5"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5c5f58]">
                {p.brand} · {p.id}
              </p>
              <h2
                id="variant-dialog-title"
                className="mt-0.5 text-base font-extrabold leading-snug text-[#191a16]"
              >
                {p.title}
              </h2>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-extrabold">{formatINR(effectivePrice)}</span>
                {mrp > effectivePrice && (
                  <s className="text-xs text-[#666962]">{formatINR(mrp)}</s>
                )}
                {off > 0 && (
                  <span className="rounded bg-[#eaf6ef] px-1.5 py-0.5 text-[11px] font-bold text-[#13724c]">
                    {off}% off
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeVariantModal}
            aria-label="Close options dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f6f6f3] hover:bg-[#e5e6e1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">
              Choose {p.optionName ?? "option"}
            </span>
            <Link
              href={`/product/${p.slug}`}
              onClick={closeVariantModal}
              className="text-xs font-semibold underline underline-offset-2"
            >
              View full details
            </Link>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {p.variants.map((v) => {
              const stk = getEffectiveStock(p.id, v.sku, v.stock);
              const active = selectedSku === v.sku;
              return (
                <button
                  key={v.sku}
                  type="button"
                  disabled={stk <= 0}
                  aria-pressed={active}
                  onClick={() => setSelectedSku(v.sku)}
                  className={`min-h-[44px] min-w-[52px] rounded-xl border px-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    active
                      ? "border-[#191a16] bg-[#191a16] text-white"
                      : "border-[#d5d6d0] bg-white text-[#191a16] hover:border-[#191a16]"
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-xs font-semibold text-[#13724c]">
            {selectedVariant
              ? `${selectedStock} in demo stock`
              : `Please choose a ${(p.optionName ?? "variant").toLowerCase()} before adding.`}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={!selectedVariant || selectedStock <= 0}
            onClick={() => {
              if (!selectedVariant) return;
              addToCart(p.id, selectedVariant.sku, 1);
              closeVariantModal();
            }}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#ffda24] px-4 text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-45"
          >
            <ShoppingCart className="h-4 w-4" />
            Add to cart
          </button>
          <button
            type="button"
            disabled={!selectedVariant || selectedStock <= 0}
            onClick={() => {
              if (!selectedVariant) return;
              startBuyNow(p.id, selectedVariant.sku, 1);
              closeVariantModal();
              router.push("/checkout?intent=buy_now");
            }}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#191a16] px-4 text-sm font-extrabold text-white hover:bg-[#31322b] disabled:opacity-45"
          >
            Buy now
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
