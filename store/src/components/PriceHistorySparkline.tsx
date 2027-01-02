"use client";

import React from "react";
import { TrendingDown } from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/currency";

export interface PricePoint {
  at: string;
  pricePaise: number;
  note: string;
}

/**
 * Honest price-history sparkline rendering ONLY genuinely recorded prices
 * (baseline catalogue price + real local admin adjustments / future Postgres snapshots).
 * Never invents fake historical dips or inflated past MRPs.
 */
export function PriceHistorySparkline({
  basePricePaise,
  currentPricePaise,
  recordedPoints,
}: {
  basePricePaise: number;
  currentPricePaise: number;
  recordedPoints: PricePoint[];
}) {
  const points: PricePoint[] = [
    { at: "Catalogue baseline", pricePaise: basePricePaise, note: "Verified seed" },
    ...recordedPoints,
  ];
  const last = points[points.length - 1];
  if (!last || last.pricePaise !== currentPricePaise) {
    points.push({ at: "Current", pricePaise: currentPricePaise, note: "Live price" });
  }

  const prices = points.map((p) => p.pricePaise);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = Math.max(100, max - min);
  const width = 280;
  const height = 56;
  const pad = 8;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : pad + (i / (points.length - 1)) * (width - pad * 2);
    const y =
      max === min
        ? height / 2
        : height - pad - ((p.pricePaise - min) / range) * (height - pad * 2);
    return { x, y, p };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const hasChange = max > min;

  return (
    <div className="rounded-2xl border border-[#efefec] bg-white p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#191a16]">
          <TrendingDown className="h-4 w-4 text-[#13724c]" />
          Recorded price history ({points.length} {points.length === 1 ? "point" : "points"})
        </span>
        <span className="font-bold text-[#5c5f58]">
          Low: {formatINR(min)} · High: {formatINR(max)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-2.5 h-14 w-full overflow-visible"
        role="img"
        aria-label={`Price history from ${formatINR(min)} to ${formatINR(max)}`}
      >
        <polyline
          fill="none"
          stroke={hasChange ? "#13724c" : "#b19b26"}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {coords.map((c, idx) => (
          <circle key={`${c.p.at}-${idx}`} cx={c.x} cy={c.y} r="3.5" fill="#191a16" />
        ))}
      </svg>

      <p className="mt-1 text-[10.5px] text-[#666962]">
        {hasChange
          ? `Latest change recorded ${points[points.length - 1]?.at.includes("T") ? formatISTDateTime(points[points.length - 1]!.at) + " IST" : "in this session"}. Zero simulated past dips.`
          : "Price has stayed steady since baseline import. Updates recorded automatically in local admin edits or connected Postgres snapshots."}
      </p>
    </div>
  );
}
