"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("dalton-reduced-motion")
    ? "instant"
    : "smooth";
}

export function CategoryRail({
  children,
  active,
}: {
  children: ReactNode;
  active: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const rail = ref.current;
    if (!rail) return;

    function measure() {
      if (!rail) return;
      const start = rail.scrollLeft <= 1;
      const end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
      setEdges((old) =>
        old.start === start && old.end === end ? old : { start, end }
      );
    }

    const observer = new ResizeObserver(measure);
    observer.observe(rail);

    // Only paint whole labels; keep all links tabbable and touch-scrollable.
    const visibility = new IntersectionObserver(
      (entries) => {
        for (const item of entries) {
          (item.target as HTMLElement).dataset.clipped = String(
            item.intersectionRatio < 0.985
          );
        }
      },
      { root: rail, threshold: [0, 0.985, 1] }
    );

    for (const link of rail.querySelectorAll("a")) {
      observer.observe(link);
      visibility.observe(link);
    }

    const selected = rail.querySelector<HTMLElement>("[aria-current]");
    if (selected) {
      rail.scrollLeft =
        selected.offsetLeft - (rail.clientWidth - selected.offsetWidth) / 2;
    }

    measure();
    rail.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      visibility.disconnect();
      rail.removeEventListener("scroll", measure);
    };
  }, [active]);

  function shift(direction: number) {
    const rail = ref.current;
    if (!rail) return;
    const links = Array.from(rail.querySelectorAll("a"));
    const { scrollLeft: left, clientWidth: width } = rail;
    const next = links.find((a) => a.offsetLeft + a.offsetWidth > left + width + 1);
    const previous = [...links].reverse().find((a) => a.offsetLeft < left - 1);
    const target =
      direction > 0
        ? (next?.offsetLeft ?? rail.scrollWidth)
        : previous
          ? previous.offsetLeft + previous.offsetWidth - width
          : 0;
    rail.scrollTo({ left: Math.max(0, target), behavior: scrollBehavior() });
  }

  const arrow =
    "group grid h-11 w-10 shrink-0 place-items-center rounded-full focus-visible:outline-offset-[-3px] disabled:opacity-30 sm:w-11";
  const icon =
    "h-8 w-8 rounded-full border border-[#e5e6e1] bg-white p-1.5 text-[#191a16] transition-colors group-enabled:group-hover:border-[#ffda24] group-enabled:group-hover:bg-[#ffda24]";

  return (
    <>
      <button
        type="button"
        className={arrow}
        disabled={edges.start}
        aria-label="Previous categories"
        aria-controls="department-links"
        onClick={() => shift(-1)}
      >
        <ChevronLeft aria-hidden="true" className={icon} />
      </button>
      <div
        ref={ref}
        id="department-links"
        className="no-scrollbar relative flex min-w-0 flex-1 snap-x snap-mandatory items-center gap-4 overflow-x-auto overscroll-x-contain [&>a]:flex [&>a]:min-h-11 [&>a]:max-w-full [&>a]:snap-start [&>a]:items-center [&>a]:justify-center [&>a]:whitespace-normal [&>a]:text-center [&>a]:leading-tight [&>a]:[overflow-wrap:anywhere] [&>a:focus-visible]:outline-offset-[-3px] [&>a[data-clipped=true]:not(:focus)]:pointer-events-none [&>a[data-clipped=true]:not(:focus)]:opacity-0"
        onFocus={(event) => {
          const link = event.target.closest("a");
          if (link) {
            const rail = event.currentTarget;
            const x = link.offsetLeft - rail.scrollLeft;
            if (x < 0 || x + link.offsetWidth > rail.clientWidth) {
              rail.scrollLeft = link.offsetLeft;
            }
          }
        }}
        onKeyDown={(event) => {
          const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
          if (
            !keys.includes(event.key) ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
          ) {
            return;
          }
          event.preventDefault();
          const links = Array.from(event.currentTarget.querySelectorAll("a"));
          const index = links.indexOf(event.target as HTMLAnchorElement);
          const destination =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? links.length - 1
                : index + (event.key === "ArrowRight" ? 1 : -1);
          links[destination]?.focus({ preventScroll: true });
        }}
      >
        {children}
      </div>
      <button
        type="button"
        className={arrow}
        disabled={edges.end}
        aria-label="Next categories"
        aria-controls="department-links"
        onClick={() => shift(1)}
      >
        <ChevronRight aria-hidden="true" className={icon} />
      </button>
      <Link
        href="/categories"
        aria-label="See all categories"
        className="flex min-h-11 shrink-0 items-center text-xs font-extrabold text-[#191a16] hover:underline"
      >
        <span className="rounded-lg bg-[#fff4b8] px-2 py-2 transition-colors hover:bg-[#ffda24] sm:px-3">
          See all
        </span>
      </Link>
    </>
  );
}
