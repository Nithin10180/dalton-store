"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Camera,
  ChevronLeft,
  ChevronRight,
  Heart,
  LayoutGrid,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  Tag,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/currency";
import type { SearchSuggestion } from "@/lib/search";
import type { Department } from "@/lib/types";
import { BrandMark } from "./BrandMark";
import { CategoryRail } from "./CategoryRail";
import { HeaderAccountMenu } from "./HeaderAccountMenu";
import { LanguageSwitcher, useLanguage } from "./LanguageProvider";
import { ThemeToggle } from "./ThemeToggle";
import { VoiceSearchButton } from "./VoiceSearchButton";
import { useStore } from "./StoreProvider";

export interface NavDepartment extends Department {
  coverImage: string;
}

function groupSlug(group: string): string {
  return group
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function Header({ departments }: { departments: NavDepartment[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    cartCount,
    paymentMode,
    openPinModal,
    categoriesDrawerOpen,
    setCategoriesDrawerOpen,
    recordSearchQuery,
  } = useStore();
  const { t } = useLanguage();
  const unreadNotifs = state.notifications.filter((n) => !n.read).length;

  // Search state
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestIdx, setActiveSuggestIdx] = useState(-1);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Mega menu state (desktop)
  const [megaOpen, setMegaOpen] = useState(false);
  const [megaDeptSlug, setMegaDeptSlug] = useState(departments[0]?.slug ?? "fashion");
  const megaTriggerRef = useRef<HTMLButtonElement>(null);
  const megaPanelRef = useRef<HTMLDivElement>(null);

  // Mobile Categories drawer state
  const [drawerDeptSlug, setDrawerDeptSlug] = useState<string | null>(null);
  const [drawerFilter, setDrawerFilter] = useState("");
  const productCount = departments
    .reduce((sum, dept) => sum + dept.demoProducts, 0)
    .toLocaleString("en-IN");

  useEffect(() => {
    if (!categoriesDrawerOpen) {
      setDrawerDeptSlug(null);
      setDrawerFilter("");
    }
  }, [categoriesDrawerOpen]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    function closeMenus() {
      setMegaOpen(false);
      setCategoriesDrawerOpen(false);
    }
    desktop.addEventListener("change", closeMenus);
    return () => desktop.removeEventListener("change", closeMenus);
  }, [setCategoriesDrawerOpen]);

  const activeMegaDept = useMemo(
    () => departments.find((d) => d.slug === megaDeptSlug) ?? departments[0],
    [departments, megaDeptSlug]
  );

  const activeDrawerDept = useMemo(
    () =>
      drawerDeptSlug
        ? departments.find((d) => d.slug === drawerDeptSlug) ?? null
        : null,
    [departments, drawerDeptSlug]
  );

  // Sync query input when landing on /search?q=...
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (pathname === "/search") {
      const q = new URLSearchParams(window.location.search).get("q") ?? "";
      setQuery(q);
    }
  }, [pathname]);

  // Global "/" shortcut to focus search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (e.key === "/" && !isEditable && !megaOpen && !categoriesDrawerOpen) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        if (suggestOpen) setSuggestOpen(false);
        if (megaOpen) {
          setMegaOpen(false);
          megaTriggerRef.current?.focus();
        }
        if (categoriesDrawerOpen) setCategoriesDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen, categoriesDrawerOpen, suggestOpen, setCategoriesDrawerOpen]);

  // Click outside to close suggestions and mega menu
  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setSuggestOpen(false);
      }
      if (
        megaOpen &&
        megaPanelRef.current &&
        !megaPanelRef.current.contains(e.target as Node) &&
        megaTriggerRef.current &&
        !megaTriggerRef.current.contains(e.target as Node)
      ) {
        setMegaOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [megaOpen]);

  // Debounced live search suggestions
  const fetchSuggestions = useCallback(async (val: string) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch(
        `/api/search?mode=suggest&q=${encodeURIComponent(val)}`,
        { signal: ctrl.signal }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { suggestions: SearchSuggestion[] };
      setSuggestions(data.suggestions ?? []);
      setActiveSuggestIdx(-1);
    } catch {
      // aborted
    }
  }, []);

  useEffect(() => {
    if (!suggestOpen) return;
    const t = setTimeout(() => {
      void fetchSuggestions(query);
    }, 150);
    return () => clearTimeout(t);
  }, [query, suggestOpen, fetchSuggestions]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestOpen(false);
    const trimmed = query.trim();
    if (trimmed) {
      recordSearchQuery(trimmed);
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/search");
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!suggestOpen || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestIdx((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    } else if (e.key === "Enter" && activeSuggestIdx >= 0) {
      const item = suggestions[activeSuggestIdx];
      if (item) {
        e.preventDefault();
        setSuggestOpen(false);
        router.push(item.href);
      }
    }
  };

  const currentDeptSlug = pathname.startsWith("/category/")
    ? pathname.split("/")[2] ?? ""
    : "";

  return (
    <>
      {/* Subtle persistent demo status bar */}
      <div className="no-print border-b border-[#f0df78] bg-[#fff9dd] text-[#3d3106]">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-1.5 text-[11px] font-semibold sm:px-5 lg:px-6">
          <span className="truncate">
            {paymentMode === "demo"
              ? "Portfolio demo • Simulated orders & prices • No real payment or delivery"
              : "Test Mode • Razorpay sandbox configuration active"}
          </span>
          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <div className="hidden items-center gap-4 sm:flex">
              <Link href="/offers" className="hover:underline">
                Offers &amp; Kits
              </Link>
              <Link href="/collections/marvel" className="hover:underline">
                Marvel
              </Link>
              <Link href="/compare" className="hover:underline">
                Compare ({state.compareIds.length})
              </Link>
              <Link href="/help" className="hover:underline">
                Help
              </Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("dalton:open-command-palette"))}
                aria-label="Open quick jump command palette (Ctrl+K)"
                className="hidden rounded-lg border border-[#d6c97a] bg-white/70 px-2 py-0.5 text-[10.5px] font-extrabold text-[#191a16] hover:bg-white lg:inline-flex"
              >
                Ctrl+K
              </button>
            </div>
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* Main sticky header */}
      <header className="no-print sticky top-0 z-40 border-b border-[#e5e6e1] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5 lg:px-6">
          {/* Row 1: logo, PIN, search (desktop), account/orders/saved/cart */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 lg:flex-nowrap lg:gap-5 lg:py-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link
                href="/"
                aria-label="DALTON home"
                className="shrink-0 rounded-lg focus-visible:outline-offset-4"
              >
                <BrandMark compact={false} animated />
              </Link>

              <button
                type="button"
                onClick={openPinModal}
                aria-label={`Change delivery PIN code, currently ${state.deliveryCity} ${state.deliveryPin}`}
                className="hidden min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 text-left transition-colors hover:bg-[#f6f6f3] md:inline-flex"
              >
                <MapPin className="h-4 w-4 shrink-0 text-[#5c5f58]" />
                <span className="leading-tight">
                  <span className="block text-[10.5px] font-semibold text-[#5c5f58]">
                    {t.deliverTo}
                  </span>
                  <span className="block whitespace-nowrap text-[12.5px] font-extrabold text-[#191a16]">
                    {state.deliveryCity} {state.deliveryPin}
                  </span>
                </span>
              </button>
            </div>

            {/* Mobile/tablet PIN + Cart row */}
            <div className="flex items-center gap-1.5 lg:order-3 lg:gap-2">
              <button
                type="button"
                onClick={openPinModal}
                aria-label={`Delivery PIN ${state.deliveryPin}`}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#e5e6e1] px-2.5 text-[11.5px] font-bold text-[#191a16] md:hidden"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[72px] truncate">{state.deliveryCity}</span>
              </button>

              {/* Desktop / Laptop session-aware account & nav controls */}
              <HeaderAccountMenu />
              <Link
                href="/notifications"
                aria-label={`Notifications${unreadNotifs > 0 ? `, ${unreadNotifs} unread` : ""}`}
                className="relative hidden min-h-[44px] items-center justify-center rounded-xl px-2.5 text-[#191a16] hover:bg-[#f6f6f3] xl:inline-flex"
              >
                <Bell className="h-4 w-4 shrink-0" />
                {unreadNotifs > 0 && (
                  <span className="absolute right-1.5 top-2 h-2 w-2 rounded-full bg-[#d62f45]" />
                )}
              </Link>
              <Link
                href="/orders"
                className="hidden min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold text-[#191a16] hover:bg-[#f6f6f3] lg:inline-flex"
              >
                <Package className="h-4 w-4 shrink-0" />
                <span>{t.orders}</span>
              </Link>
              <Link
                href="/saved"
                className="hidden min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold text-[#191a16] hover:bg-[#f6f6f3] lg:inline-flex"
              >
                <Heart className="h-4 w-4 shrink-0" />
                <span className="hidden xl:inline">{t.wishlist}</span>
                {state.saved.length > 0 && (
                  <span className="rounded-full bg-[#f6f6f3] px-1.5 py-0.5 text-[11px] font-extrabold text-[#191a16]">
                    {state.saved.length}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("dalton:open-mini-cart"))}
                aria-label="Open quick bag drawer"
                className="hidden min-h-[42px] shrink-0 items-center justify-center rounded-xl border border-[#e5e6e1] bg-white px-2.5 text-[#191a16] transition-colors hover:bg-[#f6f6f3] md:inline-flex lg:min-h-[44px]"
              >
                <ShoppingBag className="h-4 w-4" />
              </button>

              <Link
                href="/cart"
                aria-label={`Open cart, ${cartCount} items`}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#ffda24] px-3 text-[13px] font-extrabold text-[#191a16] transition-colors hover:bg-[#ffce00] lg:min-h-[44px] lg:px-4"
              >
                <ShoppingCart className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{t.cart}</span>
                <span
                  data-testid="header-cart-count"
                  className="grid h-5 min-w-[20px] place-items-center rounded-full bg-[#191a16] px-1 text-[11px] font-extrabold text-white"
                >
                  {cartCount}
                </span>
              </Link>
            </div>

            {/* Central responsive search bar */}
            <div
              ref={searchWrapRef}
              className="relative order-3 w-full lg:order-2 lg:mx-2 lg:min-w-0 lg:flex-1"
            >
              <form
                onSubmit={handleSearchSubmit}
                role="search"
                className="flex h-11 w-full items-center gap-2 rounded-xl border border-transparent bg-[#f4f4f1] px-3 focus-within:border-[#b19b26] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#ffda24]/50"
              >
                <Search className="h-4 w-4 shrink-0 text-[#5c5f58]" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onFocus={() => setSuggestOpen(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSuggestOpen(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={`${t.searchPlaceholder} (${productCount})`}
                  role="combobox"
                  aria-label="Search all products"
                  aria-autocomplete="list"
                  aria-expanded={suggestOpen && suggestions.length > 0}
                  aria-controls="dalton-search-suggestions"
                  aria-activedescendant={
                    activeSuggestIdx >= 0
                      ? `dalton-suggest-${activeSuggestIdx}`
                      : undefined
                  }
                  className="min-w-0 flex-1 bg-transparent text-[13.5px] font-medium text-[#191a16] placeholder:text-[#666962] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search text"
                    className="rounded-full p-1 text-[#5c5f58] hover:bg-[#e5e6e1]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <VoiceSearchButton
                  onTranscript={(text) => {
                    setQuery(text);
                    recordSearchQuery(text);
                    setSuggestOpen(false);
                    router.push(`/search?q=${encodeURIComponent(text)}`);
                  }}
                />
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("dalton:open-visual-search"))}
                  aria-label="Visual image search"
                  title="Search by image"
                  className="rounded-full p-1.5 text-[#5c5f58] hover:bg-[#e5e6e1] hover:text-[#191a16]"
                >
                  <Camera className="h-4 w-4" />
                </button>
                <kbd className="hidden rounded border border-[#deded8] bg-white px-1.5 py-0.5 text-[11px] font-bold text-[#666962] xl:inline">
                  /
                </kbd>
              </form>

              {suggestOpen && suggestions.length > 0 && (
                <div
                  id="dalton-search-suggestions"
                  role="listbox"
                  aria-label="Search suggestions"
                  className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[65dvh] overflow-y-auto rounded-2xl border border-[#e5e6e1] bg-white p-1.5 shadow-2xl"
                >
                  <div className="flex items-center justify-between px-2.5 py-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#5c5f58]">
                      {query.trim() ? "Suggestions" : "Popular searches"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSuggestOpen(false)}
                      className="text-[11px] font-bold text-[#5c5f58] hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  {suggestions.map((item, idx) => (
                    <button
                      key={`${item.kind}-${item.href}-${idx}`}
                      id={`dalton-suggest-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={idx === activeSuggestIdx}
                      onClick={() => {
                        setSuggestOpen(false);
                        router.push(item.href);
                      }}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        idx === activeSuggestIdx ? "bg-[#fff9dd]" : "hover:bg-[#f6f6f3]"
                      }`}
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="h-9 w-9 shrink-0 rounded-lg border border-[#efefec] bg-white object-contain p-0.5"
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f6f6f3] text-[#5c5f58]">
                          <Search className="h-4 w-4" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-[#191a16]">
                          {item.label}
                        </span>
                        {item.subtitle && (
                          <span className="block truncate text-[11px] text-[#5c5f58]">
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                      {item.pricePaise !== undefined && (
                        <span className="shrink-0 whitespace-nowrap text-[12.5px] font-extrabold text-[#191a16]">
                          {formatINR(item.pricePaise)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Swipeable Department Rail + accessible Categories Mega Menu button */}
          <nav
            aria-label="Departments"
            className="flex items-center gap-0.5 border-t border-[#f0f0ec] sm:gap-1"
          >
            <button
              ref={megaTriggerRef}
              type="button"
              aria-expanded={megaOpen || categoriesDrawerOpen}
              aria-controls={
                categoriesDrawerOpen
                  ? "dalton-mobile-categories"
                  : megaOpen
                    ? "dalton-mega-menu"
                    : undefined
              }
              onClick={() => {
                if (window.matchMedia("(min-width: 1024px)").matches) {
                  setMegaOpen((prev) => !prev);
                } else {
                  setDrawerDeptSlug(null);
                  setDrawerFilter("");
                  setCategoriesDrawerOpen(true);
                }
              }}
              className="inline-flex min-h-11 min-w-10 shrink-0 items-center justify-center gap-1.5 bg-white text-[12.5px] font-extrabold text-[#191a16] hover:text-black sm:pr-2"
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span className="sr-only sm:not-sr-only">Categories</span>
            </button>

            <CategoryRail active={currentDeptSlug}>
              <Link
                href="/search?audience=Men"
                className="shrink-0 whitespace-nowrap py-2 text-[12.5px] font-semibold text-[#3f413c] hover:text-[#191a16]"
              >
                Men
              </Link>
              <Link
                href="/search?audience=Women"
                className="shrink-0 whitespace-nowrap py-2 text-[12.5px] font-semibold text-[#3f413c] hover:text-[#191a16]"
              >
                Women
              </Link>
              <Link
                href="/offers"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap py-2 text-[12.5px] font-extrabold text-[#13724c] hover:underline"
              >
                <Tag className="h-3.5 w-3.5" />
                Offers
              </Link>
              {departments.map((d) => {
                const isActive = currentDeptSlug === d.slug;
                return (
                  <Link
                    key={d.slug}
                    href={`/category/${d.slug}`}
                    aria-current={isActive ? "location" : undefined}
                    className={`relative shrink-0 whitespace-nowrap py-2 text-[12.5px] transition-colors ${
                      isActive
                        ? "rounded-lg bg-[#fff4b8] px-2 font-extrabold text-[#191a16]"
                        : "font-semibold text-[#474944] hover:text-[#191a16]"
                    }`}
                  >
                    {d.key}
                    {isActive && (
                      <span className="sr-only"> (selected)</span>
                    )}
                  </Link>
                );
              })}
            </CategoryRail>
          </nav>
        </div>

        {/* Desktop 3-column Categories Mega Menu */}
        {megaOpen && activeMegaDept && (
          <div
            ref={megaPanelRef}
            id="dalton-mega-menu"
            role="region"
            aria-label="All 21 departments mega menu"
            className="hidden border-t border-[#e5e6e1] bg-white shadow-2xl lg:block"
          >
            <div className="mx-auto grid max-w-[1600px] grid-cols-[260px_minmax(0,1fr)_230px] gap-0 px-6">
              {/* Column 1: scrollable 21 departments */}
              <div className="max-h-[min(520px,calc(100dvh-160px))] overflow-y-auto border-r border-[#efefec] pb-3 pr-2">
                <div className="sticky top-0 z-10 bg-white py-2">
                  <Link
                    href="/categories"
                    onClick={() => setMegaOpen(false)}
                    className="flex min-h-11 items-center justify-between rounded-xl bg-[#ffda24] px-3 text-[13px] font-extrabold hover:bg-[#ffce00]"
                  >
                    All categories ({departments.length})
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/search"
                    onClick={() => setMegaOpen(false)}
                    className="flex min-h-10 items-center px-3 text-[13px] font-bold hover:underline"
                  >
                    Shop all {productCount} products
                  </Link>
                </div>
                {departments.map((dept) => {
                  const active = dept.slug === activeMegaDept.slug;
                  return (
                    <button
                      key={dept.slug}
                      type="button"
                      onMouseEnter={() => setMegaDeptSlug(dept.slug)}
                      onFocus={() => setMegaDeptSlug(dept.slug)}
                      onClick={() => {
                        setMegaOpen(false);
                        router.push(`/category/${dept.slug}`);
                      }}
                      className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                        active
                          ? "bg-[#fff9dd] font-extrabold text-[#191a16]"
                          : "font-semibold text-[#3f413c] hover:bg-[#f6f6f3]"
                      }`}
                    >
                      <img
                        src={dept.coverImage}
                        alt=""
                        className="h-8 w-8 shrink-0 rounded-lg border border-[#efefec] bg-white object-contain p-0.5"
                      />
                      <span className="min-w-0 flex-1">{dept.display}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#73766f]" />
                    </button>
                  );
                })}
              </div>

              {/* Column 2: Stocked subcategories / groups */}
              <div className="max-h-[min(520px,calc(100dvh-160px))] overflow-y-auto px-6 py-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-extrabold tracking-tight text-[#191a16]">
                      {activeMegaDept.display}
                    </h3>
                    <p className="text-xs text-[#5c5f58]">
                      {activeMegaDept.demoProducts} stocked demo products ·{" "}
                      {Object.keys(activeMegaDept.groups).length} groups
                    </p>
                  </div>
                  <Link
                    href={`/category/${activeMegaDept.slug}`}
                    onClick={() => setMegaOpen(false)}
                    className="rounded-xl bg-[#ffda24] px-4 py-2 text-xs font-extrabold text-[#191a16] hover:bg-[#ffce00]"
                  >
                    Shop all
                  </Link>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-3">
                  {Object.entries(activeMegaDept.groups).map(([name, count]) => (
                    <Link
                      key={name}
                      href={`/category/${activeMegaDept.slug}/${groupSlug(name)}`}
                      onClick={() => setMegaOpen(false)}
                      className="flex min-h-[42px] items-center justify-between rounded-xl border border-[#efefec] px-3 py-2 text-[13px] font-semibold text-[#191a16] hover:border-[#191a16] hover:bg-[#fafaf7]"
                    >
                      <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
                      <span className="ml-2 shrink-0 text-[11px] font-bold text-[#666962]">
                        {count}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Column 3: Collections & Audience shortcuts */}
              <div className="max-h-[min(520px,calc(100dvh-160px))] overflow-y-auto border-l border-[#efefec] bg-[#fafaf7] px-5 py-5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5c5f58]">
                  Shop by shopper
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {["Men", "Women", "Kids", "Unisex"].map((aud) => (
                    <Link
                      key={aud}
                      href={`/search?audience=${aud}`}
                      onClick={() => setMegaOpen(false)}
                      className="rounded-lg border border-[#e5e6e1] bg-white px-3 py-1.5 text-xs font-bold hover:border-[#191a16]"
                    >
                      {aud}
                    </Link>
                  ))}
                </div>

                <p className="mt-6 text-[11px] font-extrabold uppercase tracking-wider text-[#5c5f58]">
                  Collections &amp; Tools
                </p>
                <div className="mt-2.5 flex flex-col gap-2 text-[13px] font-bold">
                  <Link
                    href="/offers"
                    onClick={() => setMegaOpen(false)}
                    className="rounded-xl bg-white px-3 py-2.5 hover:bg-[#fff9dd]"
                  >
                    Special offers &amp; coupons
                  </Link>
                  <Link
                    href="/search?sort=discount"
                    onClick={() => setMegaOpen(false)}
                    className="rounded-xl bg-white px-3 py-2.5 hover:bg-[#fff9dd]"
                  >
                    Best discounts
                  </Link>
                  <Link
                    href="/collections/marvel"
                    onClick={() => setMegaOpen(false)}
                    className="rounded-xl bg-white px-3 py-2.5 hover:bg-[#fff9dd]"
                  >
                    Marvel collection
                  </Link>
                  <Link
                    href="/collections/archive"
                    onClick={() => setMegaOpen(false)}
                    className="rounded-xl bg-white px-3 py-2.5 hover:bg-[#fff9dd]"
                  >
                    Archive collection
                  </Link>
                  <Link
                    href="/offers#kits"
                    onClick={() => setMegaOpen(false)}
                    className="rounded-xl bg-white px-3 py-2.5 hover:bg-[#fff9dd]"
                  >
                    Build a kit
                  </Link>
                  <Link
                    href="/offers#budget"
                    onClick={() => setMegaOpen(false)}
                    className="rounded-xl bg-white px-3 py-2.5 hover:bg-[#fff9dd]"
                  >
                    Shop by budget
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMegaOpen(false);
                    megaTriggerRef.current?.focus();
                  }}
                  className="mt-5 w-full rounded-xl border border-[#e5e6e1] bg-white py-2 text-xs font-bold text-[#5c5f58] hover:text-[#191a16]"
                >
                  Close menu (Esc)
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile & Tablet full-height Categories Drawer */}
      {categoriesDrawerOpen && (
        <div
          id="dalton-mobile-categories"
          className="fixed inset-0 z-50 flex bg-black/50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Browse all 21 departments"
        >
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#e5e6e1] px-4 py-3">
              {activeDrawerDept ? (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerDeptSlug(null);
                    setDrawerFilter("");
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1 text-sm font-extrabold"
                >
                  <ChevronLeft className="h-5 w-5" />
                  Back
                </button>
              ) : (
                <h2 className="text-base font-extrabold">All 21 departments</h2>
              )}
              <button
                type="button"
                onClick={() => setCategoriesDrawerOpen(false)}
                aria-label="Close categories"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f6f6f3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-[#efefec] p-3">
              <input
                type="search"
                value={drawerFilter}
                onChange={(e) => setDrawerFilter(e.target.value)}
                placeholder={
                  activeDrawerDept
                    ? `Filter ${activeDrawerDept.key} groups...`
                    : "Filter departments..."
                }
                aria-label="Filter category list"
                className="h-11 w-full rounded-xl bg-[#f6f6f3] px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#ffda24]"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {activeDrawerDept ? (
                <div className="space-y-2">
                  <Link
                    href={`/category/${activeDrawerDept.slug}`}
                    onClick={() => setCategoriesDrawerOpen(false)}
                    className="flex min-h-[46px] items-center justify-center rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16]"
                  >
                    Shop all {activeDrawerDept.display} ({activeDrawerDept.demoProducts})
                  </Link>
                  {Object.entries(activeDrawerDept.groups)
                    .filter(([name]) =>
                      name.toLowerCase().includes(drawerFilter.toLowerCase())
                    )
                    .map(([name, count]) => (
                      <Link
                        key={name}
                        href={`/category/${activeDrawerDept.slug}/${groupSlug(name)}`}
                        onClick={() => setCategoriesDrawerOpen(false)}
                        className="flex min-h-[46px] items-center justify-between rounded-xl border border-[#efefec] px-3.5 text-sm font-bold text-[#191a16]"
                      >
                        <span>{name}</span>
                        <span className="text-xs text-[#666962]">{count}</span>
                      </Link>
                    ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <Link
                    href="/categories"
                    onClick={() => setCategoriesDrawerOpen(false)}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#e5e6e1] text-sm font-extrabold"
                  >
                    All categories &amp; subcategories
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/search"
                    onClick={() => setCategoriesDrawerOpen(false)}
                    className="flex min-h-[46px] items-center justify-center rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16]"
                  >
                    Shop all {productCount} products
                  </Link>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {departments
                      .filter(
                        (d) =>
                          d.display
                            .toLowerCase()
                            .includes(drawerFilter.toLowerCase()) ||
                          d.key.toLowerCase().includes(drawerFilter.toLowerCase())
                      )
                      .map((dept) => (
                        <button
                          key={dept.slug}
                          type="button"
                          onClick={() => {
                            setDrawerDeptSlug(dept.slug);
                            setDrawerFilter("");
                          }}
                          className="flex min-h-[60px] items-center gap-2 rounded-xl border border-[#efefec] bg-[#fafaf7] p-2 text-left text-[12px] font-bold text-[#191a16]"
                        >
                          <img
                            src={dept.coverImage}
                            alt=""
                            className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-0.5"
                          />
                          <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">
                            {dept.display}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div
            className="flex-1"
            onClick={() => setCategoriesDrawerOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
