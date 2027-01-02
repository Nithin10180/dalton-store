"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, RefreshCw, Shirt, ShoppingCart } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { useStore, type CatalogIndexItem } from "@/components/StoreProvider";

export default function CompleteYourLookPage() {
  const { catalogMap, addManyToCart, saveCustomKit, getEffectivePrice, showToast } = useStore();
  const [audience, setAudience] = useState<"Men" | "Women" | "Kids">("Men");
  const [colour, setColour] = useState("");
  const [budgetRupees, setBudgetRupees] = useState("3500");
  const [seed, setSeed] = useState(0);

  const products = useMemo(() => [...catalogMap.values()], [catalogMap]);
  const maxPaise = Math.max(99900, (Number(budgetRupees) || 3500) * 100);

  const outfit = useMemo(() => {
    const filter = (kws: string[], dept?: string): CatalogIndexItem[] => {
      const c = colour.trim().toLowerCase();
      return products
        .filter((p) => p.variants.some((v) => v.stock > 0))
        .filter((p) => {
          const aud = p.audience.toLowerCase();
          return aud === audience.toLowerCase() || (audience !== "Kids" && aud === "unisex");
        })
        .filter((p) => !dept || p.category.toLowerCase().includes(dept.toLowerCase()))
        .filter((p) => {
          const hay = `${p.title} ${p.subcategory}`.toLowerCase();
          return kws.some((k) => hay.includes(k)) && (!c || hay.includes(c));
        })
        .sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    };

    const pick = (pool: CatalogIndexItem[], offset: number) =>
      pool.length > 0 ? pool[(seed + offset) % pool.length] : null;

    const top = pick(filter(["shirt", "t-shirt", "kurta", "top", "polo"], "Fashion"), 0);
    const bottom = pick(filter(["jeans", "trousers", "track", "skirt"], "Fashion"), 1);
    const shoe = pick(filter(["shoe", "sneaker", "clog", "sandal", "flat"], "Footwear"), 2);
    const acc = pick(filter(["watch", "belt", "bag", "sunglass", "wallet"]), 3);

    const picks = [
      top ? { slot: "Topwear", item: top } : null,
      bottom ? { slot: "Bottomwear", item: bottom } : null,
      shoe ? { slot: "Footwear", item: shoe } : null,
      acc ? { slot: "Accessory", item: acc } : null,
    ].filter((x): x is NonNullable<typeof x> => Boolean(x));

    // Respect budget ceiling
    let sum = 0;
    const within = [];
    for (const p of picks) {
      const pr = getEffectivePrice(p.item);
      if (sum + pr <= maxPaise || within.length === 0) {
        within.push(p);
        sum += pr;
      }
    }
    return { items: within, totalPaise: sum };
  }, [products, audience, colour, maxPaise, seed, getEffectivePrice]);

  return (
    <div className="space-y-6">
      <div>
        <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5c5f58]">
          <Shirt className="h-4 w-4" /> Smart Outfit Builder
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Complete Your Look
        </h1>
        <p className="text-xs text-[#5c5f58]">
          Pairs verified shirts, T-shirts, jeans, trousers, footwear, and accessories within your budget.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-3xl border border-[#e5e6e1] bg-white p-5 sm:grid-cols-4">
        <label className="text-xs font-bold">
          Shopper
          <select value={audience} onChange={(e) => setAudience(e.target.value as "Men" | "Women" | "Kids")} className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm font-semibold">
            <option value="Men">Men</option>
            <option value="Women">Women</option>
            <option value="Kids">Kids</option>
          </select>
        </label>
        <label className="text-xs font-bold">
          Preferred colour (optional)
          <input value={colour} onChange={(e) => setColour(e.target.value)} placeholder="e.g. black, blue" className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm" />
        </label>
        <label className="text-xs font-bold">
          Budget cap (₹)
          <input type="number" min={999} step={250} value={budgetRupees} onChange={(e) => setBudgetRupees(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm font-extrabold" />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#191a16] bg-[#fff9dd] text-xs font-extrabold"
          >
            <RefreshCw className="h-4 w-4" /> Shuffle look
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {outfit.items.map(({ slot, item }) => (
          <Link key={`${slot}-${item.id}`} href={`/product/${item.slug}`} className="flex flex-col rounded-2xl border border-[#e5e6e1] bg-white p-3 hover:border-[#191a16]">
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5c5f58]">{slot}</span>
            <img src={item.image} alt={item.imageAlt} className="my-2 aspect-square w-full rounded-xl bg-[#fafaf7] object-contain p-2" />
            <p className="line-clamp-2 text-xs font-extrabold">{item.title}</p>
            <p className="mt-auto pt-1 text-sm font-extrabold text-[#13724c]">{formatINR(getEffectivePrice(item))}</p>
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5">
        <div>
          <p className="text-xs font-bold text-[#5c5f58]">Complete outfit total</p>
          <p className="text-2xl font-extrabold">{formatINR(outfit.totalPaise)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              saveCustomKit({
                title: `${audience} outfit (${formatINR(outfit.totalPaise)})`,
                source: "outfit",
                budgetPaise: maxPaise,
                productIds: outfit.items.map((x) => x.item.id),
                skuByProductId: Object.fromEntries(
                  outfit.items.map((x) => [x.item.id, x.item.variants[0]?.sku ?? ""])
                ),
              })
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#191a16] bg-white px-4 text-xs font-extrabold"
          >
            <Bookmark className="h-4 w-4" /> Save look
          </button>
          <button
            type="button"
            onClick={() => {
              const lines = outfit.items
                .map((x) => ({
                  productId: x.item.id,
                  sku: x.item.variants.find((v) => v.stock > 0)?.sku ?? x.item.variants[0]?.sku ?? "",
                  quantity: 1,
                }))
                .filter((l) => Boolean(l.sku));
              const res = addManyToCart(lines);
              if (!res.ok) showToast(res.message);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#ffda24] px-5 text-xs font-extrabold text-[#191a16]"
          >
            <ShoppingCart className="h-4 w-4" /> Add look to cart
          </button>
        </div>
      </div>
    </div>
  );
}
