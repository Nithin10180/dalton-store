"use client";

import React, { useState } from "react";
import { Calculator } from "lucide-react";
import { formatINR } from "@/lib/currency";

const TENURES = [3, 6, 9, 12] as const;

/**
 * Illustrative monthly EMI preview for eligible high-ticket items (>= ₹2,999).
 * Uses simple zero-cost integer-paise division clearly labelled as demo-only
 * with ZERO real bank partnerships or credit checks.
 */
export function EmiCalculator({ pricePaise }: { pricePaise: number }) {
  const [months, setMonths] = useState<(typeof TENURES)[number]>(6);
  if (pricePaise < 299900) return null;

  const monthlyPaise = Math.ceil(pricePaise / months);

  return (
    <div className="mt-3 rounded-xl border border-[#e5e6e1] bg-white p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#191a16]">
          <Calculator className="h-3.5 w-3.5 text-[#13724c]" />
          Illustrative EMI preview:
          <span className="text-[#13724c]">{formatINR(monthlyPaise)}/mo</span>
        </span>
        <div className="flex gap-1">
          {TENURES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMonths(m)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                months === m
                  ? "bg-[#191a16] text-white"
                  : "border border-[#e5e6e1] bg-[#fafaf7] text-[#5c5f58]"
              }`}
            >
              {m}m
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[10.5px] text-[#666962]">
        Equal-split demo preview ({months} × {formatINR(monthlyPaise)} ≈ {formatINR(pricePaise)}). No bank credit or live EMI is issued.
      </p>
    </div>
  );
}
