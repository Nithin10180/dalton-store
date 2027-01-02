"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, Check, Shirt, Sparkles } from "lucide-react";

interface DropIdea {
  id: string;
  title: string;
  category: "Anime" | "Marvel" | "Shirts & Pants" | "Streetwear";
  audience: string;
  note: string;
}

const DROP_IDEAS: DropIdea[] = [
  {
    id: "drop-anime-oversized-tee",
    title: "Oversized Graphic Anime T-Shirts (Cotton)",
    category: "Anime",
    audience: "Unisex",
    note: "Awaiting rights-cleared artwork / licensed supplier photos before listing.",
  },
  {
    id: "drop-anime-hoodie",
    title: "Minimalist Anime Streetwear Hoodies",
    category: "Anime",
    audience: "Unisex",
    note: "Planned fleece collection; kept out of live search until verified photos exist.",
  },
  {
    id: "drop-anime-joggers",
    title: "Japanese Streetwear Cargo Pants & Joggers",
    category: "Anime",
    audience: "Men / Unisex",
    note: "Concept sourcing request — zero placeholder stock added.",
  },
  {
    id: "drop-marvel-graphic-shirt",
    title: "Marvel Graphic T-Shirts & Casual Shirts",
    category: "Marvel",
    audience: "Men / Women / Kids",
    note: "Reserved alongside DLT-101–DLT-200 sourcing concepts; needs official licensing.",
  },
  {
    id: "drop-marvel-joggers",
    title: "Marvel Athleisure Joggers & Track Pants",
    category: "Marvel",
    audience: "Unisex",
    note: "Roadmap only — currently only Spider-Man bedding (DLT-799, DLT-800) is live.",
  },
  {
    id: "drop-linen-shirts",
    title: "More Linen, Oxford & Mandarin-Collar Shirts",
    category: "Shirts & Pants",
    audience: "Men / Women",
    note: "Expands existing 24 live shirts & tees with verified studio photos.",
  },
  {
    id: "drop-wide-trousers",
    title: "Relaxed Chinos, Cargo Trousers & Pleated Pants",
    category: "Shirts & Pants",
    audience: "Unisex",
    note: "Expands existing 9 live trousers/jeans/track pants.",
  },
  {
    id: "drop-co-ord-sets",
    title: "Matching Shirt + Pant Co-ord Sets",
    category: "Streetwear",
    audience: "Men / Women",
    note: "Pairs naturally with Complete Your Look & Smart Budget Builder.",
  },
];

const VOTES_KEY = "dalton.drop.votes.v1";

export default function UpcomingDropsPage() {
  const [votes, setVotes] = useState<string[]>([]);
  const [filter, setFilter] = useState<string>("All");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(VOTES_KEY);
      if (raw) setVotes(JSON.parse(raw) as string[]);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleVote = (id: string) => {
    setVotes((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(VOTES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const visible =
    filter === "All" ? DROP_IDEAS : DROP_IDEAS.filter((d) => d.category === filter);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#191a16] p-6 text-white sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#ffda24] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#191a16]">
          <Sparkles className="h-3.5 w-3.5" /> Sourcing Roadmap
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
          Anime, Marvel &amp; Apparel Drops
        </h1>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-white/80 sm:text-sm">
          To keep DALTON honest and copyright-safe, new shirts, pants, Anime tees, and Marvel
          apparel are <strong>not listed with fake stock or placeholder photos</strong>. Vote on
          the drops you want prioritised while shopping all live verified apparel below.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/search?dept=fashion&group=Shirts"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16]"
          >
            <Shirt className="h-4 w-4" /> Shop live Shirts &amp; Tees (24) <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/search?q=trousers"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20"
          >
            Shop live Pants &amp; Jeans (9)
          </Link>
          <Link
            href="/collections/marvel"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-extrabold text-white hover:bg-white/20"
          >
            Live Marvel items (2)
          </Link>
        </div>
      </div>

      {/* Category filters */}
      <div className="flex flex-wrap gap-2">
        {["All", "Anime", "Marvel", "Shirts & Pants", "Streetwear"].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`min-h-[38px] rounded-xl border px-4 text-xs font-extrabold ${
              filter === cat
                ? "border-[#191a16] bg-[#191a16] text-white"
                : "border-[#e5e6e1] bg-white hover:bg-[#f6f6f3]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((idea) => {
          const voted = votes.includes(idea.id);
          return (
            <article
              key={idea.id}
              className="flex flex-col rounded-2xl border border-dashed border-[#cfd1ca] bg-[#fafaf7] p-4"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="rounded bg-[#fff9dd] px-2 py-0.5 text-[#5a460b]">
                  {idea.category}
                </span>
                <span className="text-[#5c5f58]">Planned only · Not stocked</span>
              </div>
              <h2 className="mt-2.5 text-sm font-extrabold text-[#191a16]">{idea.title}</h2>
              <p className="mt-0.5 text-xs font-semibold text-[#5c5f58]">For {idea.audience}</p>
              <p className="mt-2 flex-1 text-xs leading-relaxed text-[#5c5f58]">{idea.note}</p>
              <button
                type="button"
                onClick={() => toggleVote(idea.id)}
                aria-pressed={voted}
                className={`mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                  voted
                    ? "bg-[#13724c] text-white"
                    : "border border-[#191a16] bg-white text-[#191a16] hover:bg-[#ffda24]"
                }`}
              >
                {voted ? <Check className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
                {voted ? "Interest saved on device" : "Request this drop"}
              </button>
            </article>
          );
        })}
      </div>

      <p className="rounded-2xl border border-[#e5e6e1] bg-white p-4 text-xs text-[#5c5f58]">
        <strong>Want to add real new shirts, pants, or licensed collections?</strong> Drop verified,
        rights-cleared WebP photos into your expansion queue and validate with{" "}
        <code className="rounded bg-[#f4f4f1] px-1.5 py-0.5 font-mono">npm run validate:expansion</code>{" "}
        before publishing — preserving the 1,050-product SHA-256 catalogue integrity guarantee.
        See also <Link href="/admin#concepts" className="font-bold underline">Admin Sourcing Queue (DLT-101–DLT-200)</Link>.
      </p>
    </div>
  );
}
