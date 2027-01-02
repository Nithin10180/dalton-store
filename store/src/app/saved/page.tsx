"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Heart, Plus, Share2, Sparkles, Trash2 } from "lucide-react";
import { buildPersonalizedRecommendations } from "@/lib/recommendations";
import { ProductCard } from "@/components/ProductCard";
import { useStore, type CatalogIndexItem } from "@/components/StoreProvider";

export default function SavedPage() {
  const {
    state,
    catalogMap,
    createNamedWishlist,
    deleteNamedWishlist,
    toggleProductInWishlist,
    clearRecentlyViewed,
    clearSearchHistory,
    showToast,
  } = useStore();
  const [newListName, setNewListName] = useState("");
  const [activeListId, setActiveListId] = useState<string>("all");

  const products = useMemo(() => [...catalogMap.values()], [catalogMap]);

  const savedItems = useMemo(() => {
    if (activeListId === "all") {
      return state.saved
        .map((id) => catalogMap.get(id))
        .filter((p): p is CatalogIndexItem => Boolean(p));
    }
    const list = state.namedWishlists.find((w) => w.id === activeListId);
    if (!list) return [];
    return list.productIds
      .map((id) => catalogMap.get(id))
      .filter((p): p is CatalogIndexItem => Boolean(p));
  }, [activeListId, catalogMap, state.namedWishlists, state.saved]);

  const recommendations = useMemo(
    () =>
      buildPersonalizedRecommendations({
        products,
        recentlyViewedIds: state.recentlyViewed,
        savedIds: state.saved,
        cartProductIds: state.cart.map((l) => l.productId),
        limit: 5,
      }),
    [products, state.cart, state.recentlyViewed, state.saved]
  );

  const handleShareList = async () => {
    const ids = savedItems.map((p) => p.id).join(",");
    const shareUrl = `${window.location.origin}/search?q=${encodeURIComponent(ids.slice(0, 60))}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Shareable link copied to clipboard");
    } catch {
      showToast("Copy blocked by browser — share from the address bar");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Wishlist ({savedItems.length})
          </h1>
          <p className="mt-1 text-xs text-[#5c5f58] sm:text-sm">
            Organise saved finds into named collections. Syncs when signed in.
          </p>
        </div>
        {savedItems.length > 0 && (
          <button
            type="button"
            onClick={() => void handleShareList()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3.5 text-xs font-extrabold hover:bg-[#f6f6f3]"
          >
            <Share2 className="h-4 w-4" /> Share list link
          </button>
        )}
      </div>

      {/* Multiple named wishlists bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e5e6e1] bg-[#fafaf7] p-3">
        <button
          type="button"
          onClick={() => setActiveListId("all")}
          className={`min-h-[36px] rounded-xl px-3.5 text-xs font-extrabold ${
            activeListId === "all" ? "bg-[#191a16] text-white" : "border border-[#e5e6e1] bg-white"
          }`}
        >
          All saved ({state.saved.length})
        </button>
        {state.namedWishlists.map((w) => (
          <div key={w.id} className="inline-flex items-center gap-1 rounded-xl border border-[#e5e6e1] bg-white px-1">
            <button
              type="button"
              onClick={() => setActiveListId(w.id)}
              className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold ${
                activeListId === w.id ? "bg-[#ffda24] text-[#191a16]" : ""
              }`}
            >
              {w.name} ({w.productIds.length})
            </button>
            <button
              type="button"
              aria-label={`Delete list ${w.name}`}
              onClick={() => {
                deleteNamedWishlist(w.id);
                if (activeListId === w.id) setActiveListId("all");
              }}
              className="p-1.5 text-[#9c3036]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newListName.trim()) return;
            const created = createNamedWishlist(newListName);
            setNewListName("");
            setActiveListId(created.id);
          }}
          className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-xs"
        >
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="New list (e.g. Diwali)"
            aria-label="New wishlist name"
            className="h-9 min-w-0 flex-1 rounded-xl border border-[#d5d6d0] bg-white px-3 text-xs"
          />
          <button
            type="submit"
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-[#ffda24] px-3 text-xs font-extrabold text-[#191a16]"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      </div>

      {savedItems.length === 0 ? (
        <div className="rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
          <Heart className="mx-auto h-10 w-10 text-[#5c5f58]" />
          <h2 className="mt-3 text-lg font-extrabold">
            {activeListId === "all" ? "Your wishlist is empty" : "No items in this list yet"}
          </h2>
          <p className="mt-1 text-sm text-[#5c5f58]">
            Tap the heart icon on any item to save it for later.
          </p>
          <Link
            href="/search"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold text-[#191a16]"
          >
            Explore products
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {state.namedWishlists.length > 0 && activeListId === "all" && (
            <p className="text-[11px] font-semibold text-[#5c5f58]">
              Assign saved items to any named list below:
            </p>
          )}
          <div className="product-grid-shell">
            <div className="dalton-grid dalton-grid-full">
              {savedItems.map((p) => (
                <div key={p.id} className="space-y-1.5">
                  <ProductCard product={p} />
                  {state.namedWishlists.length > 0 && (
                    <div className="flex flex-wrap gap-1 px-1">
                      {state.namedWishlists.map((w) => {
                        const inList = w.productIds.includes(p.id);
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => toggleProductInWishlist(w.id, p.id)}
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                              inList
                                ? "border-[#191a16] bg-[#ffda24] text-[#191a16]"
                                : "border-[#d5d6d0] bg-white text-[#5c5f58]"
                            }`}
                          >
                            {inList ? "✓ " : "+ "}{w.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Explained personalized recommendations */}
      {recommendations.length > 0 && (
        <section className="space-y-3 border-t border-[#e5e6e1] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight">
              <Sparkles className="h-4 w-4 text-[#b38c00]" /> Recommended for you
            </h2>
            <button
              type="button"
              onClick={() => {
                clearRecentlyViewed();
                clearSearchHistory();
              }}
              className="text-xs font-bold text-[#5c5f58] hover:underline"
            >
              Clear recommendation history
            </button>
          </div>
          <div className="product-grid-shell">
            <div className="dalton-grid dalton-grid-full">
              {recommendations.map(({ product, reason }) => (
                <ProductCard key={product.id} product={product} reasonBadge={reason} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
