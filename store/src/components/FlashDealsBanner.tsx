"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Flame, Gift, Shirt, Sparkles, Timer } from "lucide-react";

function getIstSecondsUntilMidnight(): number {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const secsToday =
    istNow.getUTCHours() * 3600 + istNow.getUTCMinutes() * 60 + istNow.getUTCSeconds();
  return Math.max(0, 86400 - secsToday);
}

function formatHms(total: number): string {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

/**
 * Flipkart / Amazon India style Deal-of-the-Day countdown bar + quick shortcuts
 * to Smart Budget, Complete Your Look, Gift Finder, and Upcoming Drops.
 */
export function FlashDealsBanner() {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    setRemaining(getIstSecondsUntilMidnight());
    const id = setInterval(() => setRemaining(getIstSecondsUntilMidnight()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <section
      aria-label="Daily deals and discovery tools"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5cf5f] bg-[#fffdf0] px-4 py-3"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#191a16] px-2.5 py-1 text-[11px] font-extrabold text-[#ffda24]">
          <Flame className="h-3.5 w-3.5" /> Deals of the Day
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#191a16] tabular-nums">
          <Timer className="h-3.5 w-3.5 text-[#5a460b]" />
          {remaining === null ? "Resets midnight IST" : `Ends in ${formatHms(remaining)} IST`}
        </span>
        <Link
          href="/search?sort=discount"
          className="text-xs font-extrabold text-[#13724c] underline underline-offset-2"
        >
          Shop top discounts
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
        <Link
          href="/smart-budget"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#d5d6d0] bg-white px-3 text-[#191a16] hover:bg-[#ffda24]"
        >
          <Sparkles className="h-3.5 w-3.5" /> Smart Budget
        </Link>
        <Link
          href="/complete-your-look"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#d5d6d0] bg-white px-3 text-[#191a16] hover:bg-[#ffda24]"
        >
          <Shirt className="h-3.5 w-3.5" /> Outfits
        </Link>
        <Link
          href="/gift-finder"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#d5d6d0] bg-white px-3 text-[#191a16] hover:bg-[#ffda24]"
        >
          <Gift className="h-3.5 w-3.5" /> Gifts
        </Link>
        <Link
          href="/collections/drops"
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#191a16] bg-[#191a16] px-3 text-[#ffda24] hover:opacity-90"
        >
          Upcoming Drops
        </Link>
      </div>
    </section>
  );
}
