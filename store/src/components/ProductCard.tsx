"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Heart, Plus, Scale, Share2, Zap } from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { LOW_RES_IDS, isSensitiveProduct } from "@/lib/pricing";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

export function ProductCard({
  product,
  eager = false,
  reasonBadge,
  onQuickView,
}: {
  product: CatalogIndexItem;
  eager?: boolean;
  reasonBadge?: string;
  onQuickView?: (product: CatalogIndexItem) => void;
}) {
  const router = useRouter();
  const {
    state,
    catalogMap,
    toggleSaved,
    toggleCompare,
    setCompareList,
    addToCart,
    startBuyNow,
    openVariantModal,
    getEffectivePrice,
    getEffectiveStock,
    isArchived,
    showToast,
  } = useStore();

  const effectivePrice = getEffectivePrice(product);
  const mrp = Math.max(product.mrpPaise, effectivePrice);
  const off = discountPercent(mrp, effectivePrice);
  const saved = state.saved.includes(product.id);
  const compared = state.compareIds.includes(product.id);
  const archived = isArchived(product.id);
  const totalStock = product.variants.reduce(
    (sum, v) => sum + getEffectiveStock(product.id, v.sku, v.stock),
    0
  );
  const isLifestyle = Number(product.id.slice(4)) <= 100;
  const isLowRes = LOW_RES_IDS.has(product.id);
  const isDiscreet =
    state.preferences.discreetDisplay && isSensitiveProduct(product);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (archived || totalStock <= 0) return;
    if (product.optionName || product.variants.length > 1) {
      openVariantModal(product);
      return;
    }
    const only = product.variants[0];
    if (only) addToCart(product.id, only.sku, 1);
  };

  const handleBuyNow = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (archived || totalStock <= 0) return;
    if (product.optionName || product.variants.length > 1) {
      openVariantModal(product);
      return;
    }
    const only = product.variants[0];
    if (only) {
      startBuyNow(product.id, only.sku, 1);
      router.push("/checkout?intent=buy_now");
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/product/${product.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Product link copied");
    } catch {
      showToast(url);
    }
  };

  const handleCompareSimilar = (e: React.MouseEvent) => {
    e.stopPropagation();
    const peers = [...catalogMap.values()]
      .filter((p) => p.id !== product.id && p.category === product.category && !isArchived(p.id))
      .sort(
        (a, b) =>
          Math.abs(getEffectivePrice(a) - effectivePrice) -
          Math.abs(getEffectivePrice(b) - effectivePrice)
      )
      .slice(0, 2);
    setCompareList([product.id, ...peers.map((p) => p.id)]);
    showToast(`Comparing ${product.title} with ${peers.length} similar items`);
    router.push("/compare");
  };

  return (
    <article className="group relative flex h-full min-w-0 flex-col rounded-2xl border border-[#efefec] bg-white p-2.5 transition-shadow hover:shadow-md sm:p-3">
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
                  ? "h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.04]"
                  : "h-full w-full bg-white object-contain p-2 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.04]"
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

        <div className="absolute right-1.5 top-1.5 flex flex-col gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleSaved(product.id);
            }}
            aria-label={
              saved
                ? `Remove ${product.title} from saved`
                : `Save ${product.title}`
            }
            aria-pressed={saved}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#191a16] shadow-sm motion-safe:transition-transform motion-safe:hover:scale-110 motion-safe:active:scale-90 sm:h-9 sm:w-9"
          >
            <Heart
              className="h-4 w-4 motion-safe:transition-colors"
              fill={saved ? "#d62f45" : "none"}
              stroke={saved ? "#d62f45" : "currentColor"}
            />
          </button>
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(product);
              }}
              aria-label={`Quick view ${product.title}`}
              className="hidden h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#191a16] opacity-90 shadow-sm hover:bg-[#ffda24] group-hover:opacity-100 sm:flex"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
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
          className="mt-0.5 line-clamp-2 min-h-[2.45rem] text-[13.5px] font-bold leading-snug text-[#191a16] hover:underline sm:text-[14px]"
        >
          {isDiscreet
            ? `${product.category} item (${product.id})`
            : product.title}
        </Link>

        <p className="mt-0.5 truncate text-[10.5px] font-semibold text-[#13724c]">
          {effectivePrice >= 49900 ? "Free delivery" : "₹49 delivery <₹499"}
          {product.optionName && product.variants.length > 1
            ? ` · ${product.variants.length} options`
            : ""}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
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

        {/* Independent micro-actions: Buy now, Compare, Share */}
        <div className="mt-2 flex items-center justify-between gap-1 border-t border-[#f0f0ec] pt-2 text-[10.5px] font-bold text-[#5c5f58]">
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={archived || totalStock <= 0}
            className="inline-flex min-h-[28px] items-center gap-0.5 rounded-md px-1.5 hover:bg-[#fff9dd] hover:text-[#191a16] disabled:opacity-40"
          >
            <Zap className="h-3 w-3" />
            Buy now
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCompareSimilar}
              aria-label={`Compare ${product.title} with similar items`}
              title="Auto-compare 3 similar items"
              className="hidden h-7 items-center rounded-md px-1.5 text-[10px] font-bold hover:bg-[#fff9dd] hover:text-[#191a16] sm:inline-flex"
            >
              vs.
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCompare(product);
              }}
              aria-label={`Compare ${product.title}`}
              aria-pressed={compared}
              className={`grid h-7 w-7 place-items-center rounded-md hover:bg-[#f6f6f3] ${
                compared ? "bg-[#fff9dd] text-[#191a16]" : ""
              }`}
            >
              <Scale className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label={`Share link for ${product.title}`}
              className="grid h-7 w-7 place-items-center rounded-md hover:bg-[#f6f6f3]"
            >
              <Share2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
