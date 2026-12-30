"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type DragonitePhase = "idle" | "entering" | "playing" | "exiting";

const INITIAL_DELAY_MS = 5000; // Slide after 5 seconds on load
const ENTER_MS = 420; // D slides right, Dragonite enters from left
const GIF_CYCLE_MS = 2580; // Full 36-frame Dragonite-Pixel-48.gif attack cycle
const EXIT_MS = 460; // Dragonite slides away, D returns with spring settle
const REPEAT_INTERVAL_MS = 15000; // Repeat every 15 seconds
const GIF_PATH = "/animations/dragonite-pixel-48.gif";

/**
 * Animated DALTON brand logo using the transparent 48x48 pixel-art Dragonite GIF.
 * Both the yellow D and Dragonite share the exact same reserved square slot so the
 * DALTON wordmark, search bar, and navigation never shift.
 */
export function AnimatedBrandLogo({ compact = false }: { compact?: boolean }) {
  const [phase, setPhase] = useState<DragonitePhase>("idle");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [gifFailed, setGifFailed] = useState(false);
  const [gifSrc, setGifSrc] = useState<string | null>(null);
  const [runId, setRunId] = useState(0);

  const phaseRef = useRef<DragonitePhase>("idle");
  const reducedRef = useRef(false);
  const failedRef = useRef(false);
  const visibleRef = useRef(true);
  const hasPlayedOnceRef = useRef(false);

  const blobRef = useRef<Blob | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const scheduleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefetchStartedRef = useRef(false);

  phaseRef.current = phase;
  reducedRef.current = reducedMotion;
  failedRef.current = gifFailed;

  const revokeActiveUrl = useCallback(() => {
    if (activeUrlRef.current && activeUrlRef.current.startsWith("blob:")) {
      URL.revokeObjectURL(activeUrlRef.current);
    }
    activeUrlRef.current = null;
  }, []);

  const clearTimers = useCallback(() => {
    if (scheduleTimerRef.current) {
      clearTimeout(scheduleTimerRef.current);
      scheduleTimerRef.current = null;
    }
    if (stepTimerRef.current) {
      clearTimeout(stepTimerRef.current);
      stepTimerRef.current = null;
    }
  }, []);

  const ensureBlob = useCallback(async (): Promise<Blob | null> => {
    if (blobRef.current) return blobRef.current;
    if (failedRef.current) return null;
    try {
      const res = await fetch(GIF_PATH, { cache: "force-cache" });
      if (!res.ok) throw new Error("Failed to load animation");
      const blob = await res.blob();
      blobRef.current = blob;
      return blob;
    } catch {
      setGifFailed(true);
      return null;
    }
  }, []);

  const startCycleRef = useRef<() => void>(() => {});

  const scheduleNext = useCallback((delayMs: number) => {
    if (scheduleTimerRef.current) clearTimeout(scheduleTimerRef.current);
    scheduleTimerRef.current = null;
    if (reducedRef.current || failedRef.current || !visibleRef.current) return;
    scheduleTimerRef.current = setTimeout(() => {
      if (
        phaseRef.current === "idle" &&
        !reducedRef.current &&
        !failedRef.current &&
        visibleRef.current
      ) {
        startCycleRef.current();
      }
    }, delayMs);
  }, []);

  const startCycle = useCallback(() => {
    if (
      phaseRef.current !== "idle" ||
      reducedRef.current ||
      failedRef.current ||
      !visibleRef.current
    ) {
      return;
    }
    if (scheduleTimerRef.current) {
      clearTimeout(scheduleTimerRef.current);
      scheduleTimerRef.current = null;
    }
    hasPlayedOnceRef.current = true;

    void ensureBlob().then((blob) => {
      if (
        phaseRef.current !== "idle" ||
        reducedRef.current ||
        !visibleRef.current
      ) {
        return;
      }

      revokeActiveUrl();
      // Fresh Blob object URL restarts all 36 frames deterministically from frame 1
      const nextUrl = blob ? URL.createObjectURL(blob) : GIF_PATH;
      if (nextUrl.startsWith("blob:")) activeUrlRef.current = nextUrl;

      setGifSrc(nextUrl);
      setRunId((n) => n + 1);
      setPhase("entering");

      stepTimerRef.current = setTimeout(() => {
        setPhase("playing");
        stepTimerRef.current = setTimeout(() => {
          setPhase("exiting");
          stepTimerRef.current = setTimeout(() => {
            setPhase("idle");
            setGifSrc(null);
            revokeActiveUrl();
            scheduleNext(REPEAT_INTERVAL_MS);
          }, EXIT_MS);
        }, GIF_CYCLE_MS);
      }, ENTER_MS);
    });
  }, [ensureBlob, revokeActiveUrl, scheduleNext]);

  startCycleRef.current = startCycle;

  // Respect prefers-reduced-motion and in-app reduced-motion preference
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      const reduced =
        mq.matches ||
        document.documentElement.classList.contains("dalton-reduced-motion");
      setReducedMotion(reduced);
      if (reduced) {
        clearTimers();
        setPhase("idle");
        setGifSrc(null);
        revokeActiveUrl();
      }
    };
    sync();
    mq.addEventListener("change", sync);
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      mq.removeEventListener("change", sync);
      mo.disconnect();
    };
  }, [clearTimers, revokeActiveUrl]);

  // Pause scheduling and unmount GIF when tab is hidden
  useEffect(() => {
    const onVisibility = () => {
      const visible = document.visibilityState === "visible";
      visibleRef.current = visible;
      if (!visible) {
        clearTimers();
        setPhase("idle");
        setGifSrc(null);
        revokeActiveUrl();
      } else if (!reducedRef.current && !failedRef.current) {
        scheduleNext(hasPlayedOnceRef.current ? REPEAT_INTERVAL_MS : INITIAL_DELAY_MS);
      }
    };
    visibleRef.current = document.visibilityState === "visible";
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [clearTimers, revokeActiveUrl, scheduleNext]);

  // Preload GIF once and schedule initial 5-second entrance
  useEffect(() => {
    if (reducedMotion || gifFailed) return;
    if (!prefetchStartedRef.current) {
      prefetchStartedRef.current = true;
      void ensureBlob();
    }
    if (visibleRef.current && phaseRef.current === "idle") {
      scheduleNext(hasPlayedOnceRef.current ? REPEAT_INTERVAL_MS : INITIAL_DELAY_MS);
    }
    return () => {
      clearTimers();
      revokeActiveUrl();
    };
  }, [reducedMotion, gifFailed, ensureBlob, scheduleNext, clearTimers, revokeActiveUrl]);

  // Responsive fixed square dimensions: Mobile 36px, Tablet 40px, Laptop 44px, Desktop 48px
  const slotClass = compact
    ? "h-9 w-9"
    : "h-9 w-9 sm:h-10 sm:w-10 lg:h-11 lg:w-11 xl:h-12 xl:w-12";

  const showDragonite = !reducedMotion && !gifFailed && phase !== "idle" && Boolean(gifSrc);

  return (
    <span
      data-dragonite-phase={reducedMotion || gifFailed ? "static" : phase}
      data-dragonite-run={runId}
      onPointerEnter={() => {
        if (phaseRef.current === "idle") startCycle();
      }}
      className="inline-flex shrink-0 items-center gap-1.5 font-extrabold tracking-tight text-[#191a16]"
    >
      {/* Transparent reserved icon container */}
      <span
        className={`dragonite-stage relative inline-flex shrink-0 items-center justify-center bg-transparent ${slotClass}`}
      >
        <span className="relative h-full w-full overflow-hidden bg-transparent">
          {/* Original yellow D logo */}
          <svg
            viewBox="0 0 48 46"
            aria-hidden="true"
            className={`dragonite-d-icon absolute inset-0 m-auto h-[88%] w-[88%] will-change-transform dragonite-d-${phase}`}
          >
            <path fill="#FFDA24" d="M7 5h18c27 0 26 36 0 36H2Z" />
            <path d="m17 15-2 16h9c12 0 14-16 2-16Z" fill="#191A16" />
          </svg>

          {/* Transparent 48x48 pixel-art Dragonite GIF */}
          {showDragonite && gifSrc && (
            <img
              key={runId}
              src={gifSrc}
              alt=""
              aria-hidden="true"
              width={48}
              height={48}
              decoding="sync"
              onError={() => {
                setGifFailed(true);
                setPhase("idle");
                setGifSrc(null);
                clearTimers();
                revokeActiveUrl();
              }}
              className={`dragonite-pixel-gif absolute inset-0 h-full w-full bg-transparent object-contain will-change-transform dragonite-gif-${phase}`}
            />
          )}
        </span>
      </span>

      {/* Completely stationary DALTON wordmark */}
      <span
        className={
          compact
            ? "select-none whitespace-nowrap text-[21px] leading-none tracking-[-0.055em]"
            : "select-none whitespace-nowrap text-[23px] leading-none tracking-[-0.06em] sm:text-[25px] lg:text-[28px]"
        }
      >
        DALTON
      </span>
    </span>
  );
}
