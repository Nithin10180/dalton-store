"use client";

import React from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { useStore, type CatalogIndexItem } from "@/components/StoreProvider";

export default function SavedPage() {
  const { state, catalogMap } = useStore();
  const savedItems = state.saved
    .map((id) => catalogMap.get(id))
    .filter((p): p is CatalogIndexItem => Boolean(p));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Wishlist ({savedItems.length})
        </h1>
        <p className="mt-1 text-xs text-[#5c5f58] sm:text-sm">
          Saved on this device in demo mode.
        </p>
      </div>

      {savedItems.length === 0 ? (
        <div className="rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
          <Heart className="mx-auto h-10 w-10 text-[#5c5f58]" />
          <h2 className="mt-3 text-lg font-extrabold">Your wishlist is empty</h2>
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
        <div className="product-grid-shell">
          <div className="dalton-grid dalton-grid-full">
            {savedItems.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
