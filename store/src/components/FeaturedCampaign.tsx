"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { discountPercent, formatINR } from "@/lib/currency";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

const HERO_META = [
  { id: "DLT-001", tag: "The audio edit", line1: "Big sound.", line2: "Small price.", bg: "#FFDA24", fg: "#191A16" },
  { id: "DLT-047", tag: "Running essentials", line1: "Pick up", line2: "the pace.", bg: "#B91C2E", fg: "#FFFFFF" },
  { id: "DLT-014", tag: "Desk essentials", line1: "Make every", line2: "key count.", bg: "#F1EEEB", fg: "#191A16" },
  { id: "DLT-026", tag: "The gaming edit", line1: "Ready for", line2: "round two?", bg: "#F5B914", fg: "#191A16" },
  { id: "DLT-008", tag: "Work & study · WORK500", line1: "Light carry.", line2: "Full power.", bg: "#E9EEF2", fg: "#191A16" },
  { id: "DLT-020", tag: "Instant camera edit", line1: "Click it.", line2: "Keep it.", bg: "#191A16", fg: "#FFFFFF" },
  { id: "DLT-070", tag: "Match day picks", line1: "Kick off", line2: "in style.", bg: "#14532D", fg: "#FFFFFF" },
  { id: "DLT-090", tag: "Home lighting edit", line1: "Set the", line2: "right mood.", bg: "#0F5C66", fg: "#FFFFFF" },
] as const;

export function FeaturedCampaign({
  heroProducts,
}: {
  heroProducts: CatalogIndexItem[];
}) {
  const { getEffectivePrice } = useStore();
  const [slide, setSlide] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () =>
      setReducedMotion(
        mq.matches ||
          document.documentElement.classList.contains("dalton-reduced-motion")
      );
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Optional auto-rotation every 6 seconds; pauses on hover, focus, manual pause, or reduced motion
  useEffect(() => {
    if (userPaused || hovered || focused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setSlide((prev) => (prev + 1) % HERO_META.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [userPaused, hovered, focused, reducedMotion]);

  const heroMeta = HERO_META[slide] ?? HERO_META[0];
  const heroProd =
    heroProducts.find((p) => p.id === heroMeta.id) ?? heroProducts[0];
  if (!heroProd) return null;

  const heroPrice = getEffectivePrice(heroProd);
  const heroOff = discountPercent(Math.max(heroProd.mrpPaise, heroPrice), heroPrice);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      setSlide((prev) =>
        delta < 0
          ? (prev + 1) % HERO_META.length
          : (prev - 1 + HERO_META.length) % HERO_META.length
      );
    }
  };

  return (
    <section
      aria-label="Featured campaign"
      style={{ backgroundColor: heroMeta.bg, color: heroMeta.fg }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={() => setFocused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative isolate cursor-pointer overflow-hidden rounded-3xl p-5 sm:p-7 lg:grid lg:min-h-[360px] lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-8 lg:p-10"
    >
      <div className="flex flex-col items-start gap-3 sm:gap-4">
        <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em]">
          <span className="h-[2px] w-6 bg-current" aria-hidden="true" />
          {heroMeta.tag}
        </span>
        <h1 className="text-[clamp(2rem,5.8vw,4.35rem)] font-extrabold leading-[1.01] tracking-[-0.06em]">
          {heroMeta.line1}
          <br />
          {heroMeta.line2}
        </h1>
        <p className="max-w-md text-[13.5px] font-medium opacity-90 sm:text-[15px]">
          {heroProd.title} ·{" "}
          <strong className="font-extrabold">{formatINR(heroPrice)}</strong>
          {heroProd.mrpPaise > heroPrice && (
            <s className="ml-2 opacity-70">{formatINR(heroProd.mrpPaise)}</s>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={`/product/${heroProd.slug}`}
            style={{ backgroundColor: heroMeta.fg, color: heroMeta.bg }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-extrabold after:absolute after:inset-0 after:z-10 after:content-[''] hover:underline"
          >
            Shop now
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/offers"
            className="relative z-20 inline-flex min-h-[44px] items-center rounded-xl border border-current/25 px-4 text-xs font-extrabold hover:bg-black/5"
          >
            View coupons
          </Link>
        </div>
      </div>

      <Link
        href={`/product/${heroProd.slug}`}
        aria-label={`View ${heroProd.title}`}
        className="group relative z-20 mt-5 flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl bg-white/15 lg:mt-0 lg:aspect-[16/11] lg:bg-transparent"
      >
        <img
          src={heroProd.image}
          alt={heroProd.imageAlt}
          width={heroProd.width}
          height={heroProd.height}
          loading="eager"
          fetchPriority="high"
          className="h-full w-full rounded-2xl object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.035] lg:shadow-lg"
        />
        <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-2 text-xs font-bold text-[#191a16] shadow-sm group-hover:bg-white group-hover:underline">
          View product <ArrowRight className="h-3.5 w-3.5" />
        </span>
        {heroOff > 0 && (
          <div className="absolute right-3 top-3 grid h-16 w-16 rotate-[10deg] place-content-center rounded-full bg-white text-center text-[#191a16] shadow-md sm:h-20 sm:w-20">
            <span className="text-lg font-extrabold leading-none tracking-tight sm:text-2xl">
              {heroOff}%
            </span>
            <span className="text-[10px] font-extrabold uppercase sm:text-xs">
              OFF
            </span>
          </div>
        )}
      </Link>

      {/* Independent slide + pause controls */}
      <div className="relative z-30 ml-auto mt-4 flex w-fit items-center justify-end gap-1.5 lg:absolute lg:bottom-5 lg:right-6 lg:mt-0">
        <span
          aria-live="polite"
          aria-atomic="true"
          className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-[#191a16]"
        >
          <span className="sr-only">{heroProd.title}, campaign </span>
          {String(slide + 1).padStart(2, "0")} / {String(HERO_META.length).padStart(2, "0")}
        </span>
        {!reducedMotion && (
          <button
            type="button"
            onClick={() => setUserPaused((p) => !p)}
            aria-label={userPaused ? "Resume banner rotation" : "Pause banner rotation"}
            aria-pressed={userPaused}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#191a16] shadow-sm hover:bg-white"
          >
            {userPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            setSlide((prev) => (prev - 1 + HERO_META.length) % HERO_META.length)
          }
          aria-label="Previous campaign"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#191a16] shadow-sm hover:bg-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setSlide((prev) => (prev + 1) % HERO_META.length)}
          aria-label="Next campaign"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#191a16] shadow-sm hover:bg-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
