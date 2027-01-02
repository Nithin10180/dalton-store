"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Gift, ShoppingCart } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { isSensitiveProduct } from "@/lib/pricing";
import { useStore } from "@/components/StoreProvider";

const INTEREST_KEYWORDS: Record<string, string[]> = {
  Tech: ["headphone", "earbud", "mouse", "keyboard", "speaker", "smart", "charger"],
  Fitness: ["yoga", "mat", "bottle", "rope", "band", "cricket", "sport", "shoe"],
  Home: ["mug", "lamp", "candle", "frame", "cushion", "kitchen", "organiser"],
  Reading: ["book", "notebook", "pen", "planner", "desk"],
  Fashion: ["shirt", "t-shirt", "watch", "wallet", "sunglass", "bag", "belt"],
  Kids: ["toy", "game", "puzzle", "kid", "school"],
};

export default function GiftFinderPage() {
  const { catalogMap, addToCart, saveCustomKit, getEffectivePrice } = useStore();
  const [recipient, setRecipient] = useState("Friend");
  const [occasion, setOccasion] = useState("Birthday");
  const [interest, setInterest] = useState("Tech");
  const [budgetRupees, setBudgetRupees] = useState("1500");

  const maxPaise = Math.max(29900, (Number(budgetRupees) || 1500) * 100);
  const products = useMemo(() => [...catalogMap.values()], [catalogMap]);

  const picks = useMemo(() => {
    const kws = INTEREST_KEYWORDS[interest] ?? [];
    return products
      .filter((p) => !isSensitiveProduct(p) && p.variants.some((v) => v.stock > 0))
      .filter((p) => getEffectivePrice(p) <= maxPaise)
      .map((p) => {
        const hay = `${p.title} ${p.subcategory} ${p.category}`.toLowerCase();
        const score = kws.reduce((s, k) => s + (hay.includes(k) ? 4 : 0), 0);
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || getEffectivePrice(b.p) - getEffectivePrice(a.p))
      .slice(0, 8)
      .map((x) => x.p);
  }, [products, interest, maxPaise, getEffectivePrice]);

  return (
    <div className="space-y-6">
      <div>
        <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5c5f58]">
          <Gift className="h-4 w-4" /> Gift Finder
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Find thoughtful gifts under your budget
        </h1>
        <p className="text-xs text-[#5c5f58]">
          Every pick comes from real in-stock items in the DALTON catalogue.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-3xl border border-[#e5e6e1] bg-white p-5 sm:grid-cols-4">
        <label className="text-xs font-bold">
          Recipient
          <select value={recipient} onChange={(e) => setRecipient(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm font-semibold">
            {["Friend", "Partner", "Sibling", "Parent", "Colleague", "Kid"].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Occasion
          <select value={occasion} onChange={(e) => setOccasion(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm font-semibold">
            {["Birthday", "Anniversary", "Festival", "Housewarming", "Thank You"].map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Interest
          <select value={interest} onChange={(e) => setInterest(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm font-semibold">
            {Object.keys(INTEREST_KEYWORDS).map((i) => (
              <option key={i} value={i}>{i}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Max price (₹)
          <input type="number" min={300} step={100} value={budgetRupees} onChange={(e) => setBudgetRupees(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm font-extrabold" />
        </label>
      </div>

      {picks.length === 0 ? (
        <p className="rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-8 text-center text-sm font-bold text-[#5c5f58]">
          No gifts match under ₹{budgetRupees} for {interest}. Try increasing the budget or switching interest.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">
              {picks.length} {occasion} picks for your {recipient.toLowerCase()}
            </h2>
            <button
              type="button"
              onClick={() =>
                saveCustomKit({
                  title: `${occasion} gifts for ${recipient} (${interest})`,
                  source: "gift_finder",
                  budgetPaise: maxPaise,
                  productIds: picks.slice(0, 3).map((p) => p.id),
                  skuByProductId: Object.fromEntries(
                    picks.slice(0, 3).map((p) => [p.id, p.variants[0]?.sku ?? ""])
                  ),
                })
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#191a16] bg-white px-3.5 text-xs font-extrabold"
            >
              <Bookmark className="h-3.5 w-3.5" /> Save top 3
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {picks.map((p) => (
              <div key={p.id} className="flex flex-col rounded-2xl border border-[#e5e6e1] bg-white p-3">
                <Link href={`/product/${p.slug}`}>
                  <img src={p.image} alt={p.imageAlt} className="aspect-square w-full rounded-xl bg-[#fafaf7] object-contain p-2" />
                  <p className="mt-2 line-clamp-2 text-xs font-extrabold hover:underline">{p.title}</p>
                </Link>
                <p className="mt-1 text-sm font-extrabold text-[#13724c]">{formatINR(getEffectivePrice(p))}</p>
                <button
                  type="button"
                  onClick={() => {
                    const sku = p.variants.find((v) => v.stock > 0)?.sku ?? p.variants[0]?.sku;
                    if (sku) addToCart(p.id, sku, 1);
                  }}
                  className="mt-2 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#ffda24] text-xs font-extrabold text-[#191a16]"
                >
                  <ShoppingCart className="h-3.5 w-3.5" /> Add gift
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
