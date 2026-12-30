"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "./ProductCard";
import type { CatalogIndexItem } from "./StoreProvider";

export function ProductCarousel({
  id,
  title,
  subtitle,
  products,
  viewAllHref,
  onQuickView,
  accentClass = "",
}: {
  id: string;
  title: string;
  subtitle?: string;
  products: CatalogIndexItem[];
  viewAllHref: string;
  onQuickView?: (product: CatalogIndexItem) => void;
  accentClass?: string;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const measure = () => {
      setEdges({
        start: rail.scrollLeft <= 2,
        end: rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2,
      });
    };
    const obs = new ResizeObserver(measure);
    obs.observe(rail);
    measure();
    rail.addEventListener("scroll", measure, { passive: true });
    return () => {
      obs.disconnect();
      rail.removeEventListener("scroll", measure);
    };
  }, [products.length]);

  if (products.length === 0) return null;

  const shift = (dir: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.classList.contains("dalton-reduced-motion");
    rail.scrollBy({
      left: dir * Math.max(260, rail.clientWidth * 0.8),
      behavior: reduced ? "instant" : "smooth",
    });
  };

  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={accentClass ? `rounded-3xl p-4 sm:p-6 ${accentClass}` : ""}
    >
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h2
            id={`${id}-heading`}
            className="text-xl font-extrabold tracking-tight text-[#191a16] sm:text-2xl"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#5c5f58] sm:text-[13px]">{subtitle}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={edges.start}
            onClick={() => shift(-1)}
            aria-label={`Scroll ${title} left`}
            className="hidden h-9 w-9 place-items-center rounded-full border border-[#e5e6e1] bg-white text-[#191a16] transition-colors hover:border-[#ffda24] hover:bg-[#ffda24] disabled:opacity-30 sm:grid"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={edges.end}
            onClick={() => shift(1)}
            aria-label={`Scroll ${title} right`}
            className="hidden h-9 w-9 place-items-center rounded-full border border-[#e5e6e1] bg-white text-[#191a16] transition-colors hover:border-[#ffda24] hover:bg-[#ffda24] disabled:opacity-30 sm:grid"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <Link
            href={viewAllHref}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#e5e6e1] bg-white px-3 text-xs font-extrabold text-[#191a16] hover:bg-[#fff9dd]"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div
        ref={railRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2"
      >
        {products.map((p) => (
          <div
            key={p.id}
            className="w-[46%] min-w-[162px] shrink-0 snap-start sm:w-[31%] lg:w-[23.5%] xl:w-[19%]"
          >
            <ProductCard product={p} onQuickView={onQuickView} />
          </div>
        ))}
      </div>
    </section>
  );
}
