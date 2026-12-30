"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  EyeOff,
  Heart,
  MapPin,
  Package,
  Ruler,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";

export default function AccountPage() {
  const {
    paymentMode,
    state,
    updatePreferences,
    clearRecentlyViewed,
    resetAllDemoData,
  } = useStore();
  const [confirmClear, setConfirmClear] = useState(false);
  const [storageMode, setStorageMode] = useState<"local" | "supabase">("local");

  useEffect(() => {
    let active = true;
    fetch("/api/mode")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { storageMode?: "local" | "supabase" } | null) => {
        if (active && data?.storageMode) setStorageMode(data.storageMode);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#fafaf7] border border-[#e5e6e1] p-5 sm:p-7">
        <div className="flex items-center gap-3.5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#ffda24] text-[#191a16]">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {storageMode === "supabase" ? "Account" : "Demo Profile"}
            </h1>
            <p className="text-xs text-[#5c5f58]">
              Storage: {storageMode === "supabase" ? "Supabase Auth & Postgres configured" : "Device-only offline demo"} · Payments:{" "}
              {paymentMode === "demo" ? "Simulated demo mode" : "Razorpay Test Mode"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/account/login"
            className="inline-flex min-h-[42px] items-center rounded-xl border border-[#191a16] bg-white px-4 text-xs font-extrabold hover:bg-[#fff9dd]"
          >
            Sign in
          </Link>
          <Link
            href="/account/register"
            className="inline-flex min-h-[42px] items-center rounded-xl bg-[#191a16] px-4 text-xs font-extrabold text-white"
          >
            Register
          </Link>
        </div>
      </div>

      {/* Quick navigation cards (Orders 1 tap from Account!) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/orders"
          className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]"
        >
          <Package className="h-6 w-6 shrink-0 text-[#191a16]" />
          <div>
            <p className="text-sm font-extrabold">My orders</p>
            <p className="text-xs text-[#5c5f58]">{state.orders.length} saved</p>
          </div>
        </Link>
        <Link
          href="/saved"
          className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]"
        >
          <Heart className="h-6 w-6 shrink-0 text-[#191a16]" />
          <div>
            <p className="text-sm font-extrabold">Wishlist</p>
            <p className="text-xs text-[#5c5f58]">{state.saved.length} saved</p>
          </div>
        </Link>
        <Link
          href="/account/addresses"
          className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]"
        >
          <MapPin className="h-6 w-6 shrink-0 text-[#191a16]" />
          <div>
            <p className="text-sm font-extrabold">Addresses</p>
            <p className="text-xs text-[#5c5f58]">{state.addresses.length} saved</p>
          </div>
        </Link>
        <Link
          href="/admin"
          className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]"
        >
          <Shield className="h-6 w-6 shrink-0 text-[#191a16]" />
          <div>
            <p className="text-sm font-extrabold">Admin console</p>
            <p className="text-xs text-[#5c5f58]">Local demo only</p>
          </div>
        </Link>
      </div>

      {/* Preferences & Accessibility */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <EyeOff className="h-4 w-4" /> Privacy &amp; Accessibility
          </h2>
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-[#efefec] p-3">
            <span>
              <span className="block text-sm font-bold">Discreet display</span>
              <span className="block text-xs text-[#5c5f58]">
                Hide sensitive item names in notifications and collapsed order history.
              </span>
            </span>
            <input
              type="checkbox"
              checked={state.preferences.discreetDisplay}
              onChange={(e) =>
                updatePreferences({ discreetDisplay: e.target.checked })
              }
              className="mt-1 h-5 w-5 shrink-0 accent-[#191a16]"
            />
          </label>
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-[#efefec] p-3">
            <span>
              <span className="block text-sm font-bold">Large text mode</span>
              <span className="block text-xs text-[#5c5f58]">
                Increase global typography scale for easier reading.
              </span>
            </span>
            <input
              type="checkbox"
              checked={state.preferences.largeText}
              onChange={(e) =>
                updatePreferences({ largeText: e.target.checked })
              }
              className="mt-1 h-5 w-5 shrink-0 accent-[#191a16]"
            />
          </label>
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-[#efefec] p-3">
            <span>
              <span className="block text-sm font-bold">Reduce motion</span>
              <span className="block text-xs text-[#5c5f58]">
                Disable smooth scrolling and UI transitions.
              </span>
            </span>
            <input
              type="checkbox"
              checked={state.preferences.reducedMotion}
              onChange={(e) =>
                updatePreferences({ reducedMotion: e.target.checked })
              }
              className="mt-1 h-5 w-5 shrink-0 accent-[#191a16]"
            />
          </label>
        </section>

        {/* Find my size (device-only) */}
        <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <Ruler className="h-4 w-4" /> Find my size (device only)
          </h2>
          <p className="text-xs text-[#5c5f58]">
            Stored exclusively on this browser. Never infers shopper gender or shares data.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold">
              Measurement unit
              <select
                value={state.preferences.sizeProfile.unit}
                onChange={(e) =>
                  updatePreferences({
                    sizeProfile: {
                      ...state.preferences.sizeProfile,
                      unit: e.target.value as "cm" | "in",
                    },
                  })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
              >
                <option value="cm">Centimetres (cm)</option>
                <option value="in">Inches (in)</option>
              </select>
            </label>
            <label className="text-xs font-bold">
              Preferred apparel size
              <select
                value={state.preferences.sizeProfile.apparelSize}
                onChange={(e) =>
                  updatePreferences({
                    sizeProfile: {
                      ...state.preferences.sizeProfile,
                      apparelSize: e.target.value,
                    },
                  })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
              >
                <option value="">Not set</option>
                {["XS", "S", "M", "L", "XL", "XXL"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold">
              Adult footwear (UK/India)
              <select
                value={state.preferences.sizeProfile.footwearUk}
                onChange={(e) =>
                  updatePreferences({
                    sizeProfile: {
                      ...state.preferences.sizeProfile,
                      footwearUk: e.target.value,
                    },
                  })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
              >
                <option value="">Not set</option>
                {["UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold">
              Kids age band (separate)
              <select
                value={state.preferences.sizeProfile.kidsAge}
                onChange={(e) =>
                  updatePreferences({
                    sizeProfile: {
                      ...state.preferences.sizeProfile,
                      kidsAge: e.target.value,
                    },
                  })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
              >
                <option value="">Not set</option>
                {["2–4Y", "4–6Y", "6–8Y", "8–10Y", "10–12Y"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>
      </div>

      {/* Data controls */}
      <section className="rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold">Clear local demo data</h2>
          <p className="text-xs text-[#5c5f58]">
            Remove recently viewed history or wipe all cart, wishlist, and order records on this device.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={clearRecentlyViewed}
            className="min-h-[42px] rounded-xl border border-[#d5d6d0] bg-white px-4 text-xs font-bold"
          >
            Clear recently viewed
          </button>
          {confirmClear ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  resetAllDemoData();
                  setConfirmClear(false);
                }}
                className="min-h-[42px] rounded-xl bg-[#9c3036] px-4 text-xs font-extrabold text-white"
              >
                Confirm wipe
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[42px] rounded-xl border border-[#d5d6d0] bg-white px-3 text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#9c3036]/40 bg-white px-4 text-xs font-extrabold text-[#9c3036]"
            >
              <Trash2 className="h-4 w-4" />
              Clear all data
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
