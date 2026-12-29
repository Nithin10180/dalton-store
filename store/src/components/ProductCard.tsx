"use client";

import React from "react";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { LOW_RES_IDS, isSensitiveProduct } from "@/lib/pricing";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

export function ProductCard({
  product,
  eager = false,
  reasonBadge,
}: {
  product: CatalogIndexItem;
  eager?: boolean;
  reasonBadge?: string;
}) {
  const {
    state,
    toggleSaved,
    addToCart,
    openVariantModal,
    getEffectivePrice,
    getEffectiveStock,
    isArchived,
  } = useStore();

  const effectivePrice = getEffectivePrice(product);
  const mrp = Math.max(product.mrpPaise, effectivePrice);
  const off = discountPercent(mrp, effectivePrice);
  const saved = state.saved.includes(product.id);
  const archived = isArchived(product.id);
  const totalStock = product.variants.reduce(
    (sum, v) => sum + getEffectiveStock(product.id, v.sku, v.stock),
    0
  );
  const isLifestyle = Number(product.id.slice(4)) <= 100;
  const isLowRes = LOW_RES_IDS.has(product.id);
  const isDiscreet =
    state.preferences.discreetDisplay && isSensitiveProduct(product);

  const handleQuickAdd = () => {
    if (archived || totalStock <= 0) return;
    if (product.optionName || product.variants.length > 1) {
      openVariantModal(product);
      return;
    }
    const only = product.variants[0];
    if (only) addToCart(product.id, only.sku, 1);
  };

  return (
    <article className="group relative flex min-w-0 flex-col rounded-2xl border border-[#efefec] bg-white p-2.5 transition-shadow hover:shadow-md sm:p-3">
      <div className="relative aspect-[1/1.02] w-full overflow-hidden rounded-xl bg-[#f6f6f3]">
        <Link
          href={`/product/${product.slug}`}
          className="flex h-full w-full items-center justify-center"
          aria-label={`View ${isDiscreet ? "private item" : product.title}`}
        >
          <img
            src={product.image}
            alt={isDiscreet ? "Discreet personal care item" : product.imageAlt}
            width={product.width}
            height={product.height}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            className={
              isLowRes
                ? "max-h-[160px] max-w-[160px] object-contain"
                : isLifestyle
                  ? "h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  : "h-full w-full bg-white object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03]"
            }
          />
        </Link>

        {off > 0 && (
          <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-white/95 px-1.5 py-0.5 text-[11px] font-extrabold text-[#13724c] shadow-sm">
            {off}% off
          </span>
        )}

        {totalStock <= 0 || archived ? (
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-[#191a16]/90 px-2 py-0.5 text-[11px] font-bold text-white">
            {archived ? "Archived" : "Out of stock"}
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => toggleSaved(product.id)}
          aria-label={saved ? `Remove ${product.title} from saved` : `Save ${product.title}`}
          aria-pressed={saved}
          className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#191a16] shadow-sm transition-transform hover:scale-105 active:scale-95"
        >
          <Heart
            className="h-4 w-4"
            fill={saved ? "#d62f45" : "none"}
            stroke={saved ? "#d62f45" : "currentColor"}
          />
        </button>
      </div>

      <div className="mt-2.5 flex min-w-0 flex-1 flex-col">
        {reasonBadge && (
          <span className="mb-1 inline-flex w-fit rounded bg-[#fff9dd] px-1.5 py-0.5 text-[11px] font-semibold text-[#5a460b]">
            {reasonBadge}
          </span>
        )}
        <p className="truncate text-[11px] font-semibold text-[#5c5f58]">
          {product.category} · {product.brand}
        </p>
        <Link
          href={`/product/${product.slug}`}
          className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-[13.5px] font-bold leading-snug text-[#191a16] hover:underline sm:text-[14px]"
        >
          {isDiscreet ? `${product.category} item (${product.id})` : product.title}
        </Link>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span className="whitespace-nowrap text-[15px] font-extrabold tracking-tight text-[#191a16] sm:text-[16.5px]">
              {formatINR(effectivePrice)}
            </span>
            {mrp > effectivePrice && (
              <s className="whitespace-nowrap text-[11.5px] text-[#666962]">
                {formatINR(mrp)}
              </s>
            )}
          </div>
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={archived || totalStock <= 0}
            aria-label={
              product.optionName
                ? `Choose ${product.optionName.toLowerCase()} for ${product.title}`
                : `Add ${product.title} to cart`
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ffda24] text-[#191a16] transition-colors hover:bg-[#ffce00] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#e5e6e1] disabled:text-[#787b74]"
          >
            <Plus className="h-5 w-5 stroke-[2.4]" />
          </button>
        </div>
      </div>
    </article>
  );
}
