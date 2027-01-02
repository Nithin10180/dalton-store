"use client";

import React, { useMemo, useState } from "react";
import { Check, Ruler } from "lucide-react";
import { useStore } from "./StoreProvider";

function recommendApparelSize(chestCm: number, fit: "snug" | "regular" | "relaxed"): string {
  const adjusted = chestCm + (fit === "relaxed" ? 4 : fit === "snug" ? -3 : 0);
  if (adjusted < 92) return "XS";
  if (adjusted < 97) return "S";
  if (adjusted < 102) return "M";
  if (adjusted < 107) return "L";
  if (adjusted < 113) return "XL";
  return "XXL";
}

function recommendFootwearUk(footCm: number): string {
  if (footCm < 24.3) return "UK 5";
  if (footCm < 25.2) return "UK 6";
  if (footCm < 26.0) return "UK 7";
  if (footCm < 26.9) return "UK 8";
  if (footCm < 27.8) return "UK 9";
  return "UK 10";
}

/**
 * Interactive Size & Fit Recommender Quiz inside apparel/footwear product pages.
 * Runs 100% locally in browser and optionally saves the result to Size Profile.
 */
export function SizeRecommender({
  category,
  subcategory,
}: {
  category: string;
  subcategory: string;
}) {
  const { state, updatePreferences, showToast } = useStore();
  const isFootwear = category.toLowerCase().includes("footwear") || /shoe|clog|sandal|slipper/i.test(subcategory);
  const isApparel =
    !isFootwear &&
    /fashion|innerwear|kids/i.test(category);

  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState<"cm" | "in">(state.preferences.sizeProfile.unit);
  const [measure, setMeasure] = useState(isFootwear ? "26.5" : "98");
  const [fit, setFit] = useState<"snug" | "regular" | "relaxed">("regular");

  const recommended = useMemo(() => {
    const raw = Number(measure);
    if (!Number.isFinite(raw) || raw <= 0) return null;
    const cm = unit === "in" ? raw * 2.54 : raw;
    return isFootwear ? recommendFootwearUk(cm) : recommendApparelSize(cm, fit);
  }, [measure, unit, isFootwear, fit]);

  if (!isFootwear && !isApparel) return null;

  return (
    <div className="mt-2 rounded-2xl border border-[#efefec] bg-[#fafaf7] p-3 text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between font-extrabold text-[#191a16]"
      >
        <span className="inline-flex items-center gap-1.5">
          <Ruler className="h-3.5 w-3.5 text-[#13724c]" />
          Find my size quiz
          {recommended && !open && (
            <span className="ml-1 rounded bg-[#fff9dd] px-1.5 py-0.5 text-[10px] text-[#5a460b]">
              Suggested: {recommended}
            </span>
          )}
        </span>
        <span className="text-[11px] underline">{open ? "Hide" : "Start"}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-2.5 border-t border-[#e5e6e1] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex-1 font-bold">
              {isFootwear ? `Foot length (${unit})` : `Chest (${unit})`}
              <input
                type="number"
                step="0.5"
                value={measure}
                onChange={(e) => setMeasure(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#d5d6d0] bg-white px-2.5 text-xs font-extrabold"
              />
            </label>
            <div className="flex gap-1 pt-4">
              {(["cm", "in"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`h-9 rounded-lg px-2.5 text-[11px] font-bold ${
                    unit === u ? "bg-[#191a16] text-white" : "border border-[#d5d6d0] bg-white"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {!isFootwear && (
            <div className="flex flex-wrap gap-1.5">
              {(["snug", "regular", "relaxed"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFit(f)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize ${
                    fit === f ? "bg-[#ffda24] text-[#191a16]" : "border border-[#d5d6d0] bg-white"
                  }`}
                >
                  {f} fit
                </button>
              ))}
            </div>
          )}

          {recommended && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5cf5f] bg-white p-2.5">
              <span>
                Recommended: <strong className="text-sm text-[#13724c]">{recommended}</strong>{" "}
                <span className="text-[10.5px] text-[#5c5f58]">(illustrative guide)</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  updatePreferences({
                    sizeProfile: {
                      ...state.preferences.sizeProfile,
                      unit,
                      ...(isFootwear ? { footwearUk: recommended } : { apparelSize: recommended }),
                    },
                  });
                  showToast(`Saved ${recommended} to your Size Profile`);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#191a16] px-2.5 py-1.5 text-[11px] font-extrabold text-[#ffda24]"
              >
                <Check className="h-3 w-3" /> Save size
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
