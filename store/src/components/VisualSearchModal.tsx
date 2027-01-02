"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Camera, Info, Upload, X } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { isSensitiveProduct } from "@/lib/pricing";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Computes a tiny dominant RGB colour signature purely inside browser memory
 * without storing or uploading the customer's image to any server.
 */
async function extractRgbAndTone(file: File): Promise<{ r: number; g: number; b: number; words: string[] }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode_failed"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { r: 128, g: 128, b: 128, words: [] };
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i + 3] ?? 255) < 128) continue;
      r += data[i] ?? 0;
      g += data[i + 1] ?? 0;
      b += data[i + 2] ?? 0;
      n++;
    }
    if (n > 0) {
      r = Math.round(r / n);
      g = Math.round(g / n);
      b = Math.round(b / n);
    }
    const words: string[] = [];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max < 75) words.push("black", "dark", "charcoal");
    else if (min > 205) words.push("white", "ivory", "light");
    else if (r > g + 35 && r > b + 35) words.push("red", "maroon", "coral");
    else if (b > r + 25 && b > g + 10) words.push("blue", "navy");
    else if (g > r + 20 && g > b + 20) words.push("green", "olive");
    else if (r > 180 && g > 150 && b < 110) words.push("yellow", "gold");
    else words.push("grey", "neutral", "classic");
    return { r, g, b, words };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function VisualSearchModal({ initialOpen = false }: { initialOpen?: boolean }) {
  const { catalogMap } = useStore();
  const [open, setOpen] = useState(initialOpen);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [toneInfo, setToneInfo] = useState<{ r: number; g: number; b: number; words: string[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const products = useMemo(() => [...catalogMap.values()], [catalogMap]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("dalton:open-visual-search", onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("dalton:open-visual-search", onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const matches = useMemo<CatalogIndexItem[]>(() => {
    if (!toneInfo) return [];
    return products
      .filter((p) => !isSensitiveProduct(p) && p.variants.some((v) => v.stock > 0))
      .map((p) => {
        const hay = `${p.title} ${p.subcategory} ${p.category}`.toLowerCase();
        const score = toneInfo.words.reduce((s, w) => s + (hay.includes(w) ? 5 : 0), 0);
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.p);
  }, [products, toneInfo]);

  if (!open) return null;

  const handleFile = async (file: File | null) => {
    setError("");
    setToneInfo(null);
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Unsupported file format. Please upload a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image is larger than 5 MB. Please select a smaller photo.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setBusy(true);
    try {
      const tone = await extractRgbAndTone(file);
      setToneInfo(tone);
    } catch {
      setError("Could not read that image. Try another file.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Visual image search"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <Camera className="h-5 w-5" /> Visual image search
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close visual search"
            className="grid h-9 w-9 place-items-center rounded-full bg-[#f6f6f3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 flex items-start gap-2 rounded-xl bg-[#fff9dd] p-3 text-[11.5px] font-semibold text-[#4e3e08]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Lightweight browser-only colour-tone matching (runs offline, zero uploaded storage).
            Neural CLIP/MobileNet image embeddings are not bundled in this zero-cost build.
          </span>
        </p>

        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#d5d6d0] bg-[#fafaf7] p-6 text-center hover:border-[#191a16]">
          <Upload className="h-6 w-6 text-[#5c5f58]" />
          <span className="mt-2 text-sm font-extrabold">Upload JPEG, PNG, or WebP (max 5 MB)</span>
          <span className="mt-0.5 text-xs text-[#5c5f58]">Processed temporarily in memory only</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-[#fff4f4] p-3 text-xs font-bold text-[#9c3036]">
            {error}
          </p>
        )}

        {busy && <p className="mt-3 text-xs font-semibold text-[#5c5f58]">Analysing image tone…</p>}

        {previewUrl && toneInfo && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3 rounded-xl border border-[#e5e6e1] p-2.5">
              <img src={previewUrl} alt="Uploaded preview" className="h-14 w-14 rounded-lg object-cover" />
              <div className="min-w-0 text-xs">
                <p className="font-extrabold">Dominant tone detected</p>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className="inline-block h-4 w-4 rounded-full border border-black/10"
                    style={{ backgroundColor: `rgb(${toneInfo.r},${toneInfo.g},${toneInfo.b})` }}
                  />
                  <span className="text-[#5c5f58] capitalize">{toneInfo.words.join(", ")}</span>
                </div>
              </div>
            </div>

            {matches.length === 0 ? (
              <p className="text-xs text-[#5c5f58]">
                No title-level colour matches found. Try normal text search for exact items.
              </p>
            ) : (
              <div>
                <p className="mb-2 text-xs font-extrabold">Suggested catalogue matches (by colour keywords)</p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {matches.map((p) => (
                    <Link
                      key={p.id}
                      href={`/product/${p.slug}`}
                      onClick={() => setOpen(false)}
                      className="rounded-xl border border-[#e5e6e1] bg-[#fafaf7] p-2 hover:border-[#191a16]"
                    >
                      <img src={p.image} alt={p.imageAlt} className="aspect-square w-full object-contain" />
                      <p className="mt-1 truncate text-[11px] font-extrabold">{p.title}</p>
                      <p className="text-[11px] font-bold text-[#13724c]">{formatINR(p.pricePaise)}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
