"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Heart,
  MapPin,
  Maximize2,
  MessageCircle,
  Ruler,
  Scale,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Star,
  ThumbsUp,
  TicketPercent,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { LOW_RES_IDS, calculateQuote, isSensitiveProduct } from "@/lib/pricing";
import { lookupDeliveryZone } from "@/lib/serviceability";
import { getEnrichedSpecs } from "@/lib/specs";
import { EmiCalculator } from "./EmiCalculator";
import { FrequentlyBoughtTogether } from "./FrequentlyBoughtTogether";
import { PriceHistorySparkline } from "./PriceHistorySparkline";
import { SizeRecommender } from "./SizeRecommender";
import type { PhotoSource, Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

export function ProductDetailClient({
  product,
  photoSource,
  deptSlug,
  deptDisplay,
  related,
}: {
  product: Product;
  photoSource: PhotoSource | null;
  deptSlug: string;
  deptDisplay: string;
  related: { product: CatalogIndexItem; reason: string }[];
}) {
  const router = useRouter();
  const {
    state,
    recordRecentlyViewed,
    toggleSaved,
    toggleCompare,
    addToCart,
    startBuyNow,
    getEffectivePrice,
    getEffectiveStock,
    isArchived,
    disabledCouponSet,
    setDeliveryPin,
    upsertReview,
    deleteReview,
    toggleProductAlert,
    askProductQuestion,
    voteReviewHelpful,
  } = useStore();

  const [selectedSku, setSelectedSku] = useState(
    product.optionName ? "" : product.variants[0]?.sku ?? ""
  );
  const [pinInput, setPinInput] = useState(state.deliveryPin);
  const [pinMessage, setPinMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [questionDraft, setQuestionDraft] = useState("");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [sizeUnit, setSizeUnit] = useState<"cm" | "in">(state.preferences.sizeProfile.unit);
  const [selectionError, setSelectionError] = useState("");

  // Review form state (only for delivered order owners!)
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  useEffect(() => {
    recordRecentlyViewed(product.id);
  }, [product.id, recordRecentlyViewed]);

  useEffect(() => {
    setPinInput(state.deliveryPin);
  }, [state.deliveryPin]);

  const indexItem: CatalogIndexItem = useMemo(
    () => ({
      id: product.id,
      slug: product.slug,
      title: product.title,
      category: product.category,
      subcategory: product.subcategory,
      brand: product.brand,
      audience: product.audience,
      pricePaise: product.pricePaise,
      mrpPaise: product.mrpPaise,
      image: product.image,
      imageAlt: product.imageAlt,
      width: product.width,
      height: product.height,
      optionName: product.optionName,
      variants: product.variants,
    }),
    [product]
  );

  const effectivePrice = getEffectivePrice(indexItem);
  const mrp = Math.max(product.mrpPaise, effectivePrice);
  const off = discountPercent(mrp, effectivePrice);
  const saved = state.saved.includes(product.id);
  const archived = isArchived(product.id);
  const isCompared = state.compareIds.includes(product.id);
  const isLowRes = LOW_RES_IDS.has(product.id);
  const isSensitive = isSensitiveProduct(product);
  const enrichedSpecs = useMemo(() => getEnrichedSpecs(product), [product]);
  const hasPriceAlert = state.productAlerts.some(
    (a) => a.productId === product.id && a.kind === "price_drop"
  );
  const hasStockAlert = state.productAlerts.some(
    (a) => a.productId === product.id && a.kind === "restock"
  );
  const productQa = state.productQuestions.filter((q) => q.productId === product.id);
  const shareUrl =
    typeof window !== "undefined" ? `${window.location.origin}/product/${product.slug}` : `/product/${product.slug}`;

  const selectedVariant = product.variants.find((v) => v.sku === selectedSku) ?? null;
  const selectedStock = selectedVariant
    ? getEffectiveStock(product.id, selectedVariant.sku, selectedVariant.stock)
    : 0;

  const singleQuote = useMemo(
    () =>
      calculateQuote(
        [
          {
            category: product.category,
            pricePaise: effectivePrice,
            mrpPaise: mrp,
            quantity: 1,
          },
        ],
        undefined,
        disabledCouponSet
      ),
    [product.category, effectivePrice, mrp, disabledCouponSet]
  );

  const deliveryInfo = lookupDeliveryZone(state.deliveryPin);
  const productReviews = state.reviews.filter(
    (r) => r.productId === product.id && !r.hidden
  );
  const myExistingReview = state.reviews.find((r) => r.productId === product.id);
  const deliveredOrderForProduct = state.orders.find(
    (o) =>
      o.fulfilmentState === "delivered" &&
      o.lines.some((l) => l.productId === product.id)
  );

  const handleAdd = () => {
    if (!selectedVariant) {
      setSelectionError(`Please choose a ${(product.optionName ?? "variant").toLowerCase()} first.`);
      return;
    }
    if (selectedStock <= 0 || archived) return;
    setSelectionError("");
    addToCart(product.id, selectedVariant.sku, 1);
  };

  const handleBuyNow = () => {
    if (!selectedVariant) {
      setSelectionError(`Please choose a ${(product.optionName ?? "variant").toLowerCase()} first.`);
      return;
    }
    if (selectedStock <= 0 || archived) return;
    setSelectionError("");
    startBuyNow(product.id, selectedVariant.sku, 1);
    router.push("/checkout?intent=buy_now");
  };

  const handlePinCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const res = setDeliveryPin(pinInput);
    const z = lookupDeliveryZone(pinInput);
    setPinMessage({ ok: res.ok && z.serviceable, text: res.message });
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveredOrderForProduct || !reviewTitle.trim() || !reviewBody.trim()) return;
    upsertReview({
      id: editingReviewId ?? undefined,
      productId: product.id,
      orderId: deliveredOrderForProduct.id,
      authorLabel: "Demo Purchaser",
      rating: reviewRating,
      title: reviewTitle.trim(),
      body: reviewBody.trim(),
    });
    setEditingReviewId(null);
    setReviewTitle("");
    setReviewBody("");
  };

  return (
    <div className="space-y-8 pb-20 lg:pb-6">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#5c5f58]">
        <Link href="/" className="hover:underline">
          Home
        </Link>{" "}
        /{" "}
        <Link href={`/category/${deptSlug}`} className="hover:underline">
          {deptDisplay}
        </Link>{" "}
        /{" "}
        <Link
          href={`/search?dept=${deptSlug}&group=${encodeURIComponent(product.subcategory)}`}
          className="hover:underline"
        >
          {product.subcategory}
        </Link>{" "}
        / <span className="text-[#191a16]">{product.id}</span>
      </nav>

      {/* Main side-by-side layout on tablet/laptop/desktop */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        {/* Image Panel (single honest image, no duplicate gallery slots!) */}
        <div className="md:sticky md:top-[132px] md:self-start">
          <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border border-[#efefec] bg-[#fafaf7] p-4 sm:p-6">
            <img
              src={product.image}
              alt={product.imageAlt}
              width={product.width}
              height={product.height}
              loading="eager"
              className={
                isLowRes
                  ? "max-h-[256px] max-w-[256px] rounded-xl object-contain"
                  : zoomed
                    ? "h-full w-full scale-[1.45] cursor-zoom-out object-contain transition-transform duration-200"
                    : "h-full w-full object-contain transition-transform duration-200"
              }
              onClick={() => {
                if (!isLowRes) setZoomed((z) => !z);
              }}
            />
            {!isLowRes && (
              <div className="absolute bottom-3 right-3 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  aria-label={zoomed ? "Reset image zoom" : "Zoom product image"}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/95 px-3 text-xs font-bold shadow-sm"
                >
                  <ZoomIn className="h-4 w-4" />
                  {zoomed ? "Reset" : "Zoom"}
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Open fullscreen image viewer"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-white/95 px-2.5 text-xs font-bold shadow-sm"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
          {isLowRes && (
            <p className="mt-2 rounded-xl bg-[#fff9dd] px-3 py-2 text-xs font-semibold text-[#5a460b]">
              Smaller original preview ({product.width}×{product.height} px). Magnification is
              disabled to avoid inventing detail.
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5c5f58]">
            <span>
              {photoSource?.provider ?? "Verified local photo"} · {product.width}×{product.height}
            </span>
            <Link
              href={`/credits#${product.id}`}
              className="font-bold underline underline-offset-2 hover:text-[#191a16]"
            >
              Photo credit &amp; licence
            </Link>
          </div>
        </div>

        {/* Product Info & Controls */}
        <div className="flex min-w-0 flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#5c5f58]">
              <span>{product.brand}</span>
              <span>•</span>
              <span>{product.category}</span>
              <span>•</span>
              <span>{product.id}</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold leading-tight tracking-tight text-[#191a16] sm:text-3xl">
              {product.title}
            </h1>
            <p className="mt-1 text-xs font-semibold text-[#5c5f58]">
              {product.subcategory} · For {product.audience}
              {product.audience === "Unisex" ? " (fits Men & Women listings)" : ""}
              {product.collection ? ` · ${product.collection} collection` : ""}
            </p>
          </div>

          {/* Pricing block */}
          <div className="rounded-2xl border border-[#efefec] bg-[#fafaf7] p-4">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-3xl font-extrabold tracking-tight text-[#191a16]">
                {formatINR(effectivePrice)}
              </span>
              {mrp > effectivePrice && (
                <s className="text-base font-medium text-[#666962]">
                  {formatINR(mrp)}
                </s>
              )}
              {off > 0 && (
                <span className="rounded-md bg-[#eaf6ef] px-2 py-1 text-xs font-extrabold text-[#13724c]">
                  {off}% off
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-[#5c5f58]">
              Illustrative demo price • Includes sample taxes (no tax invoice issued).
            </p>

            {/* Real coupon eligibility */}
            <div className="mt-3 space-y-1.5 border-t border-[#e5e6e1] pt-3 text-xs">
              <p className="inline-flex items-center gap-1.5 font-extrabold text-[#191a16]">
                <TicketPercent className="h-4 w-4 text-[#13724c]" />
                Coupon eligibility for 1 unit:
              </p>
              {singleQuote.bestCoupon ? (
                <p className="font-semibold text-[#13724c]">
                  Best eligible: <strong>{singleQuote.bestCoupon.code}</strong> saves{" "}
                  {formatINR(singleQuote.bestCoupon.discountPaise)} (
                  {formatINR(effectivePrice - singleQuote.bestCoupon.discountPaise)} before shipping).
                </p>
              ) : (
                <p className="text-[#5c5f58]">
                  {singleQuote.evaluations[0]?.reason}
                </p>
              )}
            </div>
            <EmiCalculator pricePaise={effectivePrice} />
          </div>

          <PriceHistorySparkline
            basePricePaise={product.pricePaise}
            currentPricePaise={effectivePrice}
            recordedPoints={state.priceHistory[product.id] ?? []}
          />

          {/* Variants / Sizes */}
          {product.optionName && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold">
                  Select {product.optionName}
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold underline underline-offset-2"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  Size &amp; fit guide
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const stk = getEffectiveStock(product.id, v.sku, v.stock);
                  const active = selectedSku === v.sku;
                  return (
                    <button
                      key={v.sku}
                      type="button"
                      disabled={stk <= 0 || archived}
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedSku(v.sku);
                        setSelectionError("");
                      }}
                      className={`min-h-[44px] min-w-[54px] rounded-xl border px-3.5 text-sm font-bold transition-colors disabled:opacity-40 ${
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
              {selectionError && (
                <p role="alert" className="mt-2 text-xs font-bold text-[#9c3036]">
                  {selectionError}
                </p>
              )}
              <SizeRecommender category={product.category} subcategory={product.subcategory} />
            </div>
          )}

          {/* Stock & Free shipping status */}
          <p className="text-sm font-bold text-[#13724c]">
            {archived
              ? "Archived item — unavailable for new demo orders"
              : selectedVariant
                ? selectedStock > 0
                  ? `${selectedStock} in demo stock • ${
                      effectivePrice >= 49900
                        ? "Free standard delivery"
                        : "₹49 delivery under ₹499"
                    }`
                  : "Out of demo stock"
                : `Choose a ${(product.optionName ?? "option").toLowerCase()} to see live stock`}
          </p>

          {/* Desktop / Tablet Action Buttons */}
          <div className="hidden gap-2.5 sm:flex sm:flex-wrap">
            <button
              type="button"
              disabled={archived || (Boolean(selectedVariant) && selectedStock <= 0)}
              onClick={handleAdd}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#ffda24] px-5 text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-45"
            >
              <ShoppingCart className="h-4 w-4" />
              Add to cart
            </button>
            <button
              type="button"
              disabled={archived || (Boolean(selectedVariant) && selectedStock <= 0)}
              onClick={handleBuyNow}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#191a16] px-5 text-sm font-extrabold text-white hover:bg-[#31322b] disabled:opacity-45"
            >
              Buy now
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => toggleSaved(product.id)}
              aria-pressed={saved}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-extrabold ${
                saved
                  ? "border-[#d62f45] bg-[#fff4f6] text-[#b42336]"
                  : "border-[#e5e6e1] bg-white hover:bg-[#f6f6f3]"
              }`}
            >
              <Heart className="h-4 w-4" fill={saved ? "#d62f45" : "none"} />
              {saved ? "Saved" : "Save to wishlist"}
            </button>
            <button
              type="button"
              onClick={() => toggleCompare(indexItem)}
              aria-pressed={isCompared}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-extrabold ${
                isCompared
                  ? "border-[#191a16] bg-[#fff9dd]"
                  : "border-[#e5e6e1] bg-white hover:bg-[#f6f6f3]"
              }`}
            >
              <Scale className="h-4 w-4" />
              {isCompared ? "In Compare" : "Add to compare"}
            </button>
            <button
              type="button"
              onClick={() => toggleProductAlert(product.id, "price_drop", Math.round(effectivePrice * 0.9))}
              aria-pressed={hasPriceAlert}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold ${
                hasPriceAlert ? "border-[#191a16] bg-[#fff9dd]" : "border-[#e5e6e1] bg-white hover:bg-[#f6f6f3]"
              }`}
            >
              <Bell className="h-4 w-4" />
              {hasPriceAlert ? "Alert set" : "Price alert"}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${product.title} — ${formatINR(effectivePrice)} on DALTON Demo: ${shareUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3.5 text-xs font-extrabold hover:bg-[#f6f6f3]"
            >
              <Share2 className="h-4 w-4" />
              WhatsApp
            </a>
            {selectedVariant && selectedStock <= 0 && (
              <button
                type="button"
                onClick={() => toggleProductAlert(product.id, "restock")}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#191a16] bg-[#fff9dd] px-3.5 text-xs font-extrabold"
              >
                <Bell className="h-4 w-4" />
                {hasStockAlert ? "Restock alert set" : "Notify when in stock"}
              </button>
            )}
          </div>

          {/* Delivery check */}
          <div className="rounded-2xl border border-[#e5e6e1] p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <MapPin className="h-4 w-4" />
              <span>Delivery estimate</span>
            </div>
            <form onSubmit={handlePinCheck} className="mt-2.5 flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                aria-label="Enter 6-digit Indian PIN code"
                className="h-10 min-w-0 flex-1 rounded-xl border border-[#d5d6d0] px-3 text-sm font-semibold"
              />
              <button
                type="submit"
                className="h-10 shrink-0 rounded-xl border border-[#191a16] px-4 text-xs font-extrabold hover:bg-[#f6f6f3]"
              >
                Check
              </button>
            </form>
            <p
              className={`mt-2 text-xs font-semibold ${
                (pinMessage ? pinMessage.ok : deliveryInfo.serviceable)
                  ? "text-[#13724c]"
                  : "text-[#9c3036]"
              }`}
            >
              {pinMessage?.text ?? deliveryInfo.message}
            </p>
          </div>

          {/* Category-specific specifications (honestly flagged demo vs verified) */}
          <div className="rounded-2xl border border-[#efefec] bg-white p-4">
            <h2 className="text-sm font-extrabold">Specifications &amp; attributes</h2>
            <dl className="mt-2.5 divide-y divide-[#f2f2ee] text-xs">
              {enrichedSpecs.map((row, idx) => (
                <div key={`${row.label}-${idx}`} className="grid grid-cols-[minmax(110px,38%)_minmax(0,1fr)] gap-2 py-2">
                  <dt className="font-bold text-[#5c5f58]">{row.label}</dt>
                  <dd className="text-[#191a16]">
                    {row.value}
                    {row.isDemoIllustrative && (
                      <span className="ml-1.5 rounded bg-[#f4f4f1] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#666962]">
                        Demo
                      </span>
                    )}
                  </dd>
                </div>
              ))}
              <div className="grid grid-cols-[minmax(110px,38%)_minmax(0,1fr)] gap-2 py-2">
                <dt className="font-bold text-[#5c5f58]">SKU reference</dt>
                <dd className="font-mono text-[#191a16]">{selectedVariant?.sku ?? product.variants[0]?.sku}</dd>
              </div>
            </dl>
            <div className="mt-3 flex items-start gap-2 border-t border-[#efefec] pt-3 text-xs text-[#5c5f58]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#13724c]" />
              <span>
                {isSensitive
                  ? "Illustrative hygiene return rule: unopened items only in demo policy (review before any real store)."
                  : "7-day simulated return, exchange, or replacement window on delivered demo orders."}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Amazon-style Frequently Bought Together bundle */}
      <FrequentlyBoughtTogether mainProduct={indexItem} mainSelectedSku={selectedSku} />

      {/* Verified Reviews Section ("No reviews yet" at launch — ZERO invented reviews) */}
      <section className="rounded-3xl border border-[#efefec] bg-[#fafaf7] p-5 sm:p-6">
        <h2 className="text-xl font-extrabold tracking-tight">Customer reviews</h2>
        <p className="mt-1 text-xs text-[#5c5f58]">
          Only owners of delivered demo orders can submit a review (max 1 per product).
        </p>

        {productReviews.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-[#d5d6d0] bg-white p-5 text-sm font-semibold text-[#5c5f58]">
            No reviews yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {productReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-[#e5e6e1] bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded bg-[#13724c] px-1.5 py-0.5 text-xs font-bold text-white">
                      {rev.rating} <Star className="h-3 w-3 fill-white" />
                    </span>
                    <span className="text-sm font-extrabold">{rev.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReviewId(rev.id);
                        setReviewRating(rev.rating);
                        setReviewTitle(rev.title);
                        setReviewBody(rev.body);
                      }}
                      className="text-xs font-bold underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReview(rev.id)}
                      aria-label="Delete review"
                      className="text-[#9c3036]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-[#3f413c]">{rev.body}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#666962]">
                  <span>{rev.authorLabel} · Verified delivered demo order</span>
                  <button
                    type="button"
                    onClick={() => voteReviewHelpful(rev.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e5e6e1] px-2 py-1 font-bold text-[#191a16] hover:bg-[#f6f6f3]"
                  >
                    <ThumbsUp className="h-3 w-3" /> Helpful ({state.reviewHelpfulVotes[rev.id] ?? 0})
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {(deliveredOrderForProduct && (!myExistingReview || editingReviewId)) && (
          <form onSubmit={handleReviewSubmit} className="mt-5 space-y-3 rounded-2xl bg-white p-4 border border-[#e5e6e1]">
            <h3 className="text-sm font-extrabold">
              {editingReviewId ? "Edit your review" : "Write a review for your delivered order"}
            </h3>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold">Rating:</label>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="rounded-lg border border-[#d5d6d0] px-2 py-1 text-xs font-bold"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} star{n > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Review headline"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Share honest feedback about this demo product"
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              className="w-full rounded-xl border border-[#d5d6d0] p-3 text-sm"
            />
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#ffda24] px-5 text-xs font-extrabold text-[#191a16]"
            >
              {editingReviewId ? "Update review" : "Submit review"}
            </button>
          </form>
        )}
      </section>

      {/* Product Q&A (zero fabricated answers) */}
      <section className="rounded-3xl border border-[#efefec] bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <MessageCircle className="h-5 w-5" /> Questions &amp; answers
        </h2>
        <p className="mt-1 text-xs text-[#5c5f58]">
          Ask about sizing, compatibility, or delivery. Saved locally in demo mode with zero fabricated replies.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (questionDraft.trim().length < 5) return;
            askProductQuestion(product.id, questionDraft);
            setQuestionDraft("");
          }}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            minLength={5}
            maxLength={280}
            value={questionDraft}
            onChange={(e) => setQuestionDraft(e.target.value)}
            placeholder="Ask a question about this product…"
            className="h-11 min-w-0 flex-1 rounded-xl border border-[#d5d6d0] px-3.5 text-sm"
          />
          <button
            type="submit"
            className="min-h-[44px] shrink-0 rounded-xl bg-[#191a16] px-5 text-xs font-extrabold text-white"
          >
            Post question
          </button>
        </form>
        {productQa.length > 0 && (
          <ul className="mt-4 space-y-2.5 text-xs">
            {productQa.map((q) => (
              <li key={q.id} className="rounded-xl border border-[#efefec] bg-[#fafaf7] p-3">
                <p className="font-extrabold text-[#191a16]">Q: {q.question}</p>
                <p className="mt-1 text-[#5c5f58]">
                  A: {q.answer ?? "Awaiting seller response (demo mode — no automated answer invented)."}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Related products */}
      {related.length > 0 && (
        <section>
          <h2 className="text-xl font-extrabold tracking-tight">Related picks</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {related.slice(0, 5).map(({ product: rp, reason }) => (
              <ProductCard key={rp.id} product={rp} reasonBadge={reason} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile single sticky purchase bar (MobileBottomNav is hidden on /product/*) */}
      <div className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#e5e6e1] bg-white px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,0.06)] sm:hidden">
        <div className="flex items-center gap-2">
          <div className="min-w-0 pr-1">
            <span className="block whitespace-nowrap text-base font-extrabold leading-tight">
              {formatINR(effectivePrice)}
            </span>
            <span className="block truncate text-[10.5px] font-semibold text-[#5c5f58]">
              {selectedVariant ? selectedVariant.label : "Select option"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={archived || (Boolean(selectedVariant) && selectedStock <= 0)}
            className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#ffda24] px-3 text-xs font-extrabold text-[#191a16] disabled:opacity-45"
          >
            Add to cart
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={archived || (Boolean(selectedVariant) && selectedStock <= 0)}
            className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#191a16] px-3 text-xs font-extrabold text-white disabled:opacity-45"
          >
            Buy now
          </button>
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxOpen && !isLowRes && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.title} fullscreen view`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen image"
            className="fixed right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white text-[#191a16]"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={product.image}
            alt={product.imageAlt}
            className="max-h-[88dvh] max-w-[92vw] rounded-2xl bg-white object-contain p-3"
          />
        </div>
      )}

      {/* Size & Fit Guide Modal */}
      {sizeGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="size-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSizeGuideOpen(false);
          }}
        >
          <div className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl sm:p-6">
            <div className="flex items-center justify-between">
              <h2 id="size-guide-title" className="text-lg font-extrabold">
                Size &amp; fit guide
              </h2>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Close size guide"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f6f6f3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              {(["cm", "in"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setSizeUnit(u)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    sizeUnit === u ? "bg-[#191a16] text-white" : "bg-[#f6f6f3]"
                  }`}
                >
                  {u === "cm" ? "Centimetres (cm)" : "Inches (in)"}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#5c5f58]">
              Adult Apparel (Illustrative reference)
            </p>
            <div className="mt-1.5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e5e6e1] text-[#5c5f58]">
                  <tr>
                    <th className="py-2 pr-3">Size</th>
                    <th className="py-2 pr-3">Chest ({sizeUnit})</th>
                    <th className="py-2">Waist ({sizeUnit})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efefec]">
                  {[
                    ["S", "91–96", "76–81", "36–38", "30–32"],
                    ["M", "97–102", "81–86", "38–40", "32–34"],
                    ["L", "102–107", "86–91", "40–42", "34–36"],
                    ["XL", "107–112", "91–97", "42–44", "36–38"],
                    ["XXL", "112–118", "97–102", "44–46", "38–40"],
                  ].map((r) => (
                    <tr key={r[0]}>
                      <td className="py-2 pr-3 font-bold">{r[0]}</td>
                      <td className="py-2 pr-3">{sizeUnit === "cm" ? r[1] : r[3]}</td>
                      <td className="py-2">{sizeUnit === "cm" ? r[2] : r[4]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#5c5f58]">
              Adult Footwear (UK / India)
            </p>
            <p className="mt-1 text-xs text-[#5c5f58]">
              UK 6 (25 cm) · UK 7 (25.8 cm) · UK 8 (26.6 cm) · UK 9 (27.5 cm) · UK 10 (28.3 cm).
              Kids footwear uses separate age-range sizing on each product option.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
