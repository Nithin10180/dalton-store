"use client";

import React from "react";
import { Building2, Home, MapPin, Truck } from "lucide-react";

/**
 * Deterministic visual barcode SVG derived from the order reference string
 * (for demo invoice print aesthetics — NOT a GS1/carrier tracking barcode).
 */
export function OrderBarcodeSvg({ value }: { value: string }) {
  const bars: { x: number; w: number }[] = [];
  let x = 4;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    for (let bit = 0; bit < 4; bit++) {
      const w = ((code >> bit) & 1) ? 3 : 1.5;
      bars.push({ x, w });
      x += w + (((code >> (bit + 2)) & 1) ? 2.5 : 1.5);
    }
  }
  const width = Math.max(120, x + 4);
  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-[#e5e6e1] bg-white px-3 py-2">
      <svg
        viewBox={`0 0 ${width} 38`}
        className="h-9 w-auto max-w-[180px]"
        role="img"
        aria-label={`Order reference barcode ${value}`}
      >
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={2} width={b.w} height={34} fill="#191a16" />
        ))}
      </svg>
      <span className="mt-0.5 font-mono text-[10px] font-bold tracking-widest text-[#191a16]">
        {value}
      </span>
    </div>
  );
}

/** Hub-to-doorstep simulated route tracker for Indian delivery visualization. */
export function OrderTransitMap({
  fulfilmentState,
  destinationCity,
  destinationPin,
}: {
  fulfilmentState: string;
  destinationCity: string;
  destinationPin: string;
}) {
  if (fulfilmentState === "cancelled") return null;

  const stops = [
    { key: "hub", label: "Bengaluru Hub", sub: "Origin (demo)", Icon: Building2, minStage: 1 },
    { key: "transit", label: "Regional Sort", sub: "In transit", Icon: Truck, minStage: 3 },
    { key: "local", label: `${destinationCity} Facility`, sub: `PIN ${destinationPin}`, Icon: MapPin, minStage: 4 },
    { key: "door", label: "Doorstep", sub: "Delivery", Icon: Home, minStage: 5 },
  ];
  const stageMap: Record<string, number> = {
    pending: 0,
    confirmed: 1,
    packed: 2,
    shipped: 3,
    out_for_delivery: 4,
    delivered: 5,
  };
  const stage = stageMap[fulfilmentState] ?? 0;

  return (
    <div className="rounded-2xl border border-[#e5e6e1] bg-[#fafaf7] p-4">
      <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#5c5f58]">
        Simulated Transit Route (Bengaluru → {destinationCity})
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stops.map(({ key, label, sub, Icon, minStage }) => {
          const reached = stage >= minStage;
          return (
            <div
              key={key}
              className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs ${
                reached
                  ? "border-[#191a16] bg-[#fff9dd]"
                  : "border-[#e5e6e1] bg-white opacity-70"
              }`}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                  reached ? "bg-[#191a16] text-[#ffda24]" : "bg-[#f0f0ec] text-[#666962]"
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-extrabold">{label}</span>
                <span className="block truncate text-[10.5px] text-[#5c5f58]">{sub}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
