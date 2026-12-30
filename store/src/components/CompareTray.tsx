"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Scale, X } from "lucide-react";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

/**
 * Persistent floating compare tray showing 1–3 chosen items from the same department.
 * Automatically hidden on checkout, orders, admin, compare, and product detail pages
 * so it never overlaps sticky purchase/checkout bars.
 */
export function CompareTray() {
  const pathname = usePathname();
  const { state, catalogMap, toggleCompare, clearCompare } = useStore();

  const hidden =
    state.compareIds.length === 0 ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/compare") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/product/");

  if (hidden) return null;

  const items = state.compareIds
    .map((id) => catalogMap.get(id))
    .filter((p): p is CatalogIndexItem => Boolean(p));

  if (items.length === 0) return null;

  return (
    <aside
      aria-label="Compare selection tray"
      className="no-print fixed bottom-[64px] left-1/2 z-40 flex w-[calc(100%-24px)] max-w-lg -translate-x-1/2 items-center justify-between gap-2.5 rounded-2xl border border-[#2f312b] bg-[#191a16] px-3 py-2 text-white shadow-2xl lg:bottom-5"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Scale className="hidden h-4 w-4 shrink-0 text-[#ffda24] sm:block" />
        <div className="flex items-center gap-1.5">
          {items.map((item) => (
            <div key={item.id} className="relative shrink-0">
              <img
                src={item.image}
                alt={item.title}
                className="h-9 w-9 rounded-lg bg-white object-contain p-0.5"
              />
              <button
                type="button"
                onClick={() => toggleCompare(item)}
                aria-label={`Remove ${item.title} from compare`}
                className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-[#ffda24] text-[#191a16]"
              >
                <X className="h-2.5 w-2.5 stroke-[3]" />
              </button>
            </div>
          ))}
        </div>
        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-xs font-extrabold">
            {items.length}/3 selected
          </p>
          <p className="truncate text-[10.5px] text-white/70">
            {items[0]?.category}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={clearCompare}
          className="text-[11px] font-bold text-white/75 hover:text-white"
        >
          Clear
        </button>
        <Link
          href="/compare"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#ffda24] px-3 text-xs font-extrabold text-[#191a16] hover:bg-[#ffce00]"
        >
          Compare ({items.length}) <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </aside>
  );
}
