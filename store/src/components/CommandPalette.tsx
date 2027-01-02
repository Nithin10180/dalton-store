"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  FolderOpen,
  Search,
  TicketPercent,
  Wrench,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/currency";
import { COUPON_RULES, isSensitiveProduct } from "@/lib/pricing";
import type { NavDepartment } from "./Header";
import { useStore } from "./StoreProvider";

interface PaletteItem {
  id: string;
  group: "Products" | "Departments" | "Subcategories" | "Coupons" | "Tools";
  label: string;
  subtitle: string;
  href: string;
  image?: string;
  pricePaise?: number;
}

function groupSlug(group: string): string {
  return group
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const TOOL_ITEMS: PaletteItem[] = [
  { id: "t-cats", group: "Tools", label: "All Categories (21)", subtitle: "Browse all 290 subcategories", href: "/categories" },
  { id: "t-smart-budget", group: "Tools", label: "Smart Budget Builder", subtitle: "Multi-product rupee optimizer", href: "/smart-budget" },
  { id: "t-outfit", group: "Tools", label: "Complete Your Look", subtitle: "Smart outfit pairing", href: "/complete-your-look" },
  { id: "t-gifts", group: "Tools", label: "Gift Finder", subtitle: "Filter by occasion, interest & budget", href: "/gift-finder" },
  { id: "t-notifs", group: "Tools", label: "Notifications", subtitle: "Order, reward & alert updates", href: "/notifications" },
  { id: "t-security", group: "Tools", label: "Account Security & MFA", subtitle: "Authenticator app & sessions", href: "/account/security" },
  { id: "t-kits", group: "Tools", label: "Build a Kit", subtitle: "Desk Reset, Match Day & Yoga Corner", href: "/offers#kits" },
  { id: "t-budget", group: "Tools", label: "Shop by Budget", subtitle: "Delivered rupee calculator", href: "/offers#budget" },
  { id: "t-compare", group: "Tools", label: "Compare Products", subtitle: "Side-by-side up to 3 items", href: "/compare" },
  { id: "t-cart", group: "Tools", label: "Shopping Cart", subtitle: "Review basket & coupons", href: "/cart" },
  { id: "t-saved", group: "Tools", label: "Wishlist", subtitle: "Saved items on this device", href: "/saved" },
  { id: "t-orders", group: "Tools", label: "My Orders", subtitle: "Receipts, returns & reorder", href: "/orders" },
  { id: "t-marvel", group: "Tools", label: "Marvel Collection", subtitle: "Verified stock & roadmap", href: "/collections/marvel" },
  { id: "t-drops", group: "Tools", label: "Anime, Marvel & Apparel Drops", subtitle: "Vote on upcoming shirts, pants & tees", href: "/collections/drops" },
  { id: "t-help", group: "Tools", label: "Help & Policies", subtitle: "Delivery, returns, privacy & cases", href: "/help" },
  { id: "t-credits", group: "Tools", label: "Photo Credits & Licences", subtitle: "1,050 verified attributions", href: "/credits" },
  { id: "t-admin", group: "Tools", label: "Admin Console", subtitle: "Catalogue, stock & sourcing queue", href: "/admin" },
];

export function CommandPalette({ departments }: { departments: NavDepartment[] }) {
  const router = useRouter();
  const { catalogMap, state, getEffectivePrice } = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!open) {
          returnFocusRef.current = document.activeElement as HTMLElement | null;
          setQuery("");
          setActiveIdx(0);
          setOpen(true);
        } else {
          setOpen(false);
          returnFocusRef.current?.focus();
        }
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
        returnFocusRef.current?.focus();
      }
    };
    const onOpenEvent = () => {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setActiveIdx(0);
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("dalton:open-command-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("dalton:open-command-palette", onOpenEvent);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const results = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const out: PaletteItem[] = [];

    if (!q) {
      out.push(...TOOL_ITEMS.slice(0, 6));
      for (const c of COUPON_RULES) {
        out.push({
          id: `c-${c.code}`,
          group: "Coupons",
          label: c.code,
          subtitle: c.label,
          href: `/offers#coupon-${c.code}`,
        });
      }
      for (const d of departments.slice(0, 6)) {
        out.push({
          id: `d-${d.slug}`,
          group: "Departments",
          label: d.display,
          subtitle: `${d.demoProducts} products`,
          href: `/category/${d.slug}`,
          image: d.coverImage,
        });
      }
      return out;
    }

    // Tools
    for (const t of TOOL_ITEMS) {
      if (`${t.label} ${t.subtitle}`.toLowerCase().includes(q)) out.push(t);
    }

    // Coupons
    for (const c of COUPON_RULES) {
      if (`${c.code} ${c.label} ${c.description}`.toLowerCase().includes(q)) {
        out.push({
          id: `c-${c.code}`,
          group: "Coupons",
          label: c.code,
          subtitle: c.label,
          href: `/offers#coupon-${c.code}`,
        });
      }
    }

    // Departments & Subcategories
    let subHits = 0;
    for (const d of departments) {
      if (`${d.key} ${d.display}`.toLowerCase().includes(q)) {
        out.push({
          id: `d-${d.slug}`,
          group: "Departments",
          label: d.display,
          subtitle: `${d.demoProducts} products`,
          href: `/category/${d.slug}`,
          image: d.coverImage,
        });
      }
      if (subHits < 6) {
        for (const [name, cnt] of Object.entries(d.groups)) {
          if (name.toLowerCase().includes(q)) {
            out.push({
              id: `s-${d.slug}-${name}`,
              group: "Subcategories",
              label: name,
              subtitle: `${d.key} · ${cnt} items`,
              href: `/category/${d.slug}/${groupSlug(name)}`,
            });
            subHits += 1;
            if (subHits >= 6) break;
          }
        }
      }
    }

    // Products (cap at 8 fast matches; respect discreetDisplay)
    let prodHits = 0;
    for (const p of catalogMap.values()) {
      const hay = `${p.id} ${p.title} ${p.brand} ${p.category} ${p.subcategory}`.toLowerCase();
      if (hay.includes(q)) {
        const hideTitle =
          state.preferences.discreetDisplay && isSensitiveProduct(p);
        out.push({
          id: `p-${p.id}`,
          group: "Products",
          label: hideTitle ? `${p.category} item (${p.id})` : p.title,
          subtitle: `${p.id} · ${p.category} · ${p.brand}`,
          href: `/product/${p.slug}`,
          image: p.image,
          pricePaise: getEffectivePrice(p),
        });
        prodHits += 1;
        if (prodHits >= 8) break;
      }
    }

    return out;
  }, [query, departments, catalogMap, state.preferences.discreetDisplay, getEffectivePrice]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const choose = (item: PaletteItem) => {
    setOpen(false);
    router.push(item.href);
  };

  const iconFor = (group: PaletteItem["group"]) => {
    if (group === "Coupons") return <TicketPercent className="h-4 w-4 text-[#13724c]" />;
    if (group === "Departments") return <Compass className="h-4 w-4 text-[#5c5f58]" />;
    if (group === "Subcategories") return <FolderOpen className="h-4 w-4 text-[#5c5f58]" />;
    return <Wrench className="h-4 w-4 text-[#5c5f58]" />;
  };

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-start justify-center bg-black/55 px-3 pt-[10dvh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
          returnFocusRef.current?.focus();
        }
      }}
    >
      <div className="dalton-surface w-full max-w-xl overflow-hidden rounded-3xl border border-[#e5e6e1] bg-white shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-[#efefec] px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-[#5c5f58]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIdx((i) =>
                  results.length ? (i - 1 + results.length) % results.length : 0
                );
              } else if (e.key === "Enter" && results[activeIdx]) {
                e.preventDefault();
                choose(results[activeIdx]!);
              }
            }}
            placeholder="Jump to any product, ID, category, coupon, or tool…"
            aria-label="Search command palette"
            className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              returnFocusRef.current?.focus();
            }}
            aria-label="Close command palette"
            className="grid h-8 w-8 place-items-center rounded-lg bg-[#f6f6f3] text-[#191a16] hover:bg-[#e5e6e1]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58dvh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#5c5f58]">
              No matches for “{query}”. Try searching{" "}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  router.push(`/search?q=${encodeURIComponent(query.trim())}`);
                }}
                className="font-extrabold text-[#191a16] underline"
              >
                full catalogue results
              </button>
              .
            </div>
          ) : (
            <ul role="listbox" aria-label="Quick jump results" className="space-y-0.5">
              {results.map((item, idx) => {
                const active = idx === activeIdx;
                return (
                  <li key={item.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => choose(item)}
                      className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                        active ? "bg-[#fff9dd]" : "hover:bg-[#f6f6f3]"
                      }`}
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="h-9 w-9 shrink-0 rounded-lg border border-[#efefec] bg-white object-contain p-0.5"
                        />
                      ) : (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#f6f6f3]">
                          {iconFor(item.group)}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold">
                          {item.label}
                        </span>
                        <span className="block truncate text-[11px] text-[#5c5f58]">
                          {item.group} · {item.subtitle}
                        </span>
                      </span>
                      {item.pricePaise !== undefined ? (
                        <span className="shrink-0 text-xs font-extrabold">
                          {formatINR(item.pricePaise)}
                        </span>
                      ) : (
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#787b74]" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#efefec] bg-[#fafaf7] px-4 py-2 text-[11px] font-semibold text-[#5c5f58]">
          <span>↑↓ Navigate · Enter Open · Esc Close</span>
          <span>1,050 products · 21 depts</span>
        </div>
      </div>
    </div>
  );
}
