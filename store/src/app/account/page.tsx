"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  Bell,
  EyeOff,
  Heart,
  LogOut,
  MapPin,
  Package,
  Ruler,
  Shield,
  ShieldCheck,
  Sparkles,
  TicketPercent,
  Trash2,
  User,
} from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/currency";
import { getUserInitials } from "@/lib/auth-ui";
import { COUPON_RULES } from "@/lib/pricing";
import { maskIndianMobile, normalizeIndianMobile } from "@/lib/phone";
import { summarizeRewards } from "@/lib/rewards";
import { useAuth } from "@/components/AuthProvider";
import { useStore } from "@/components/StoreProvider";

export default function AccountPage() {
  const {
    authenticated,
    user,
    isAdmin,
    providers,
    aal,
    refreshSession,
    signOut,
  } = useAuth();
  const {
    paymentMode,
    state,
    catalogMap,
    updatePreferences,
    clearRecentlyViewed,
    clearSearchHistory,
    resetAllDemoData,
    redeemDemoRewardPoints,
    deleteCustomKit,
    showToast,
  } = useStore();

  const [confirmClear, setConfirmClear] = useState(false);
  const [storageMode, setStorageMode] = useState<"local" | "supabase">("local");
  const [displayName, setDisplayName] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState("");
  const [orderFilter, setOrderFilter] = useState<"all" | "active" | "delivered" | "cancelled">("all");
  const [redeemPoints, setRedeemPoints] = useState("100");
  const [redeemMsg, setRedeemMsg] = useState("");

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName ?? "");
      setPhoneInput(user.phone ?? "");
    }
  }, [user]);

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

  const rewards = useMemo(() => summarizeRewards(state.rewardLedger), [state.rewardLedger]);
  const unreadNotifs = state.notifications.filter((n) => !n.read).length;

  const filteredOrders = useMemo(() => {
    if (orderFilter === "all") return state.orders;
    if (orderFilter === "cancelled") {
      return state.orders.filter((o) => o.fulfilmentState === "cancelled");
    }
    if (orderFilter === "delivered") {
      return state.orders.filter((o) => o.fulfilmentState === "delivered");
    }
    return state.orders.filter(
      (o) => !["delivered", "cancelled"].includes(o.fulfilmentState)
    );
  }, [orderFilter, state.orders]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus("");
    if (!authenticated) return;
    let normalizedPhone: string | null = null;
    if (phoneInput.trim()) {
      normalizedPhone = normalizeIndianMobile(phoneInput.trim());
      if (!normalizedPhone) {
        setProfileStatus("Enter a valid 10-digit Indian mobile number or +91 format.");
        return;
      }
    }
    setProfileSaving(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim() || null,
          phone: normalizedPhone,
          discreetDisplay: state.preferences.discreetDisplay,
          largeText: state.preferences.largeText,
          reducedMotion: state.preferences.reducedMotion,
          sizeUnit: state.preferences.sizeProfile.unit,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setProfileStatus(body?.error ?? "Unable to save profile.");
      } else {
        setProfileStatus("Profile saved to your account.");
        showToast("Profile updated");
        await refreshSession();
      }
    } catch {
      setProfileStatus("Network error while updating profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    const res = redeemDemoRewardPoints(
      Number(redeemPoints),
      "Redeemed for non-cash DALTON demo voucher preview"
    );
    setRedeemMsg(res.message);
  };

  const recentProducts = state.recentlyViewed
    .slice(0, 6)
    .map((id) => catalogMap.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 sm:p-7">
        <div className="flex items-center gap-3.5">
          {authenticated && user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.displayName}
              className="h-14 w-14 shrink-0 rounded-2xl object-cover"
            />
          ) : (
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#ffda24] text-lg font-extrabold text-[#191a16]">
              {authenticated && user ? getUserInitials(user.displayName, user.email) : <User className="h-7 w-7" />}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold tracking-tight">
              {authenticated && user
                ? user.displayName
                : storageMode === "supabase"
                  ? "Guest shopper"
                  : "Demo Profile"}
            </h1>
            <p className="text-xs text-[#5c5f58]">
              {authenticated && user ? (
                <>
                  {user.email} · {user.emailVerified ? "Verified email" : "Unverified email"}
                  {user.phone ? ` · ${maskIndianMobile(user.phone)} (unverified)` : ""}
                </>
              ) : (
                <>
                  Browsing as guest · Storage: {storageMode === "supabase" ? "Cloud ready" : "Device-only"} · Payments:{" "}
                  {paymentMode === "demo" ? "Simulated demo" : "Razorpay Test Mode"}
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {authenticated ? (
            <>
              <Link
                href="/account/security"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#191a16] bg-white px-4 text-xs font-extrabold hover:bg-[#fff9dd]"
              >
                <ShieldCheck className="h-4 w-4" /> Security
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#191a16] px-4 text-xs font-extrabold text-white"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </>
          ) : (
            <>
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
                Create account
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Quick summary tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Link href="/orders" className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]">
          <Package className="h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">Orders</p>
            <p className="text-xs text-[#5c5f58]">{state.orders.length} demo</p>
          </div>
        </Link>
        <Link href="/saved" className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]">
          <Heart className="h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">Wishlist</p>
            <p className="text-xs text-[#5c5f58]">{state.saved.length} saved</p>
          </div>
        </Link>
        <Link href="/account/addresses" className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]">
          <MapPin className="h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">Addresses</p>
            <p className="text-xs text-[#5c5f58]">{state.addresses.length} saved</p>
          </div>
        </Link>
        <Link href="/notifications" className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]">
          <Bell className="h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">Alerts</p>
            <p className="text-xs text-[#5c5f58]">{unreadNotifs} unread</p>
          </div>
        </Link>
        {(isAdmin || !authenticated) && (
          <Link href={isAdmin ? "/admin" : "/admin/login"} className="flex items-center gap-3 rounded-2xl border border-[#e5e6e1] bg-white p-4 hover:border-[#191a16]">
            <Shield className="h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-extrabold">Admin</p>
              <p className="text-xs text-[#5c5f58]">{isAdmin ? "Verified role" : "Demo / staff"}</p>
            </div>
          </Link>
        )}
      </div>

      {/* Connected customer profile editor (only shown when signed in) */}
      {authenticated && user && (
        <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold">Profile details &amp; connected sign-in</h2>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              {providers.map((p) => (
                <span key={p} className="rounded-full bg-[#fff9dd] px-2.5 py-0.5 capitalize text-[#4e3e08]">
                  {p === "azure" ? "Microsoft" : p}
                </span>
              ))}
              <span className="rounded-full bg-[#f4f4f1] px-2.5 py-0.5 text-[#5c5f58]">
                MFA: {aal === "aal2" ? "Verified" : "Optional"}
              </span>
            </div>
          </div>
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold">
              Display name
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-bold">
              Optional delivery mobile (unverified)
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98450 12345"
                className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm font-normal"
              />
            </label>
            <p className="text-[11px] text-[#5c5f58] sm:col-span-2">
              Delivery phone numbers are stored privately for courier coordination only — never
              used for login, OTP, or password recovery.
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button
                type="submit"
                disabled={profileSaving}
                className="min-h-[42px] rounded-xl bg-[#ffda24] px-5 text-xs font-extrabold text-[#191a16]"
              >
                {profileSaving ? "Saving…" : "Save profile"}
              </button>
              {profileStatus && (
                <span className="text-xs font-semibold text-[#13724c]">{profileStatus}</span>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Orders tabs preview */}
      <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold">Order history (device demo)</h2>
          <div className="flex flex-wrap gap-1.5 text-xs font-bold">
            {(["all", "active", "delivered", "cancelled"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setOrderFilter(tab)}
                className={`rounded-lg px-2.5 py-1 capitalize ${
                  orderFilter === tab
                    ? "bg-[#191a16] text-white"
                    : "bg-[#f4f4f1] text-[#5c5f58]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
        {filteredOrders.length === 0 ? (
          <p className="text-xs text-[#5c5f58]">
            No orders in this filter yet. Demo orders remain strictly separate from connected account orders.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredOrders.slice(0, 5).map((o) => (
              <Link
                key={o.id}
                href={`/orders/${o.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#efefec] bg-[#fafaf7] p-3 text-xs hover:border-[#191a16]"
              >
                <span>
                  <strong className="text-[#191a16]">{o.orderRef}</strong> · {formatINR(o.totalPaise)} ·{" "}
                  <span className="capitalize">{o.fulfilmentState.replaceAll("_", " ")}</span>
                </span>
                <span className="text-[#5c5f58]">{formatISTDateTime(o.createdAt)} IST</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* DALTON Rewards (Non-cash Demo Loyalty Programme) */}
      <section id="rewards" className="rounded-3xl border border-[#e5cf5f] bg-[#fffdf0] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5a460b]">
              <Award className="h-4 w-4" /> DALTON Rewards (Demo Loyalty)
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#191a16]">
              {rewards.pointsBalance} pts · {rewards.tier} tier
            </h2>
            <p className="text-xs text-[#5c5f58]">
              Non-cash demo points (approx. {formatINR(rewards.demoRedemptionValuePaise)} preview value).
              {rewards.nextTier
                ? ` Earn ${rewards.pointsToNextTier} more pts to reach ${rewards.nextTier}.`
                : " Highest tier reached!"}
            </p>
          </div>
          <form onSubmit={handleRedeem} className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={10}
              step={10}
              value={redeemPoints}
              onChange={(e) => setRedeemPoints(e.target.value)}
              aria-label="Points to redeem"
              className="h-10 w-24 rounded-xl border border-[#d5d6d0] bg-white px-3 text-xs font-bold"
            />
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16]"
            >
              Redeem demo voucher
            </button>
          </form>
        </div>
        {redeemMsg && <p className="text-xs font-bold text-[#13724c]">{redeemMsg}</p>}
        <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
          {[
            ["Bronze", "0–299 pts"],
            ["Silver", "300–999 pts"],
            ["Gold", "1,000–2,499 pts"],
            ["Platinum", "2,500+ pts"],
          ].map(([tier, range]) => (
            <div
              key={tier}
              className={`rounded-xl border p-2.5 ${
                rewards.tier === tier
                  ? "border-[#191a16] bg-white font-extrabold"
                  : "border-[#e5e6e1] bg-white/60 text-[#5c5f58]"
              }`}
            >
              <p>{tier}</p>
              <p className="text-[10.5px] font-semibold">{range}</p>
            </div>
          ))}
        </div>
        {state.rewardLedger.length > 0 && (
          <div className="space-y-1.5 border-t border-[#e8e5d0] pt-3 text-xs">
            <p className="font-extrabold">Recent reward history</p>
            {state.rewardLedger.slice(0, 6).map((e) => (
              <div key={e.id} className="flex justify-between gap-2">
                <span className="truncate">{e.reason}</span>
                <span
                  className={`shrink-0 font-extrabold ${
                    e.pointsDelta >= 0 ? "text-[#13724c]" : "text-[#9c3036]"
                  }`}
                >
                  {e.pointsDelta >= 0 ? `+${e.pointsDelta}` : e.pointsDelta} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Custom Kits & Coupons */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <Sparkles className="h-4 w-4" /> Saved budgets, outfits &amp; gifts
          </h2>
          {state.savedCustomKits.length === 0 ? (
            <p className="text-xs text-[#5c5f58]">
              Build combinations in{" "}
              <Link href="/smart-budget" className="font-bold underline">Smart Budget</Link>,{" "}
              <Link href="/complete-your-look" className="font-bold underline">Complete Your Look</Link>, or{" "}
              <Link href="/gift-finder" className="font-bold underline">Gift Finder</Link>.
            </p>
          ) : (
            <div className="space-y-2">
              {state.savedCustomKits.map((k) => (
                <div key={k.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#efefec] bg-[#fafaf7] p-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-extrabold">{k.title}</p>
                    <p className="text-[#5c5f58]">
                      {k.productIds.length} items · {k.source.replaceAll("_", " ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCustomKit(k.id)}
                    className="font-bold text-[#9c3036] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <TicketPercent className="h-4 w-4 text-[#13724c]" /> Available coupons
          </h2>
          <div className="space-y-2 text-xs">
            {COUPON_RULES.map((c) => (
              <Link
                key={c.code}
                href={`/offers#coupon-${c.code}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#efefec] bg-[#fafaf7] p-3 hover:border-[#191a16]"
              >
                <span>
                  <strong className="text-[#191a16]">{c.code}</strong> · {c.description}
                </span>
                <span className="shrink-0 font-bold text-[#13724c]">View</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Recently Viewed strip */}
      {recentProducts.length > 0 && (
        <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold">Recently viewed</h2>
            <button
              type="button"
              onClick={clearRecentlyViewed}
              className="text-xs font-bold text-[#5c5f58] hover:underline"
            >
              Clear history
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {recentProducts.map((p) => (
              <Link
                key={p.id}
                href={`/product/${p.slug}`}
                className="rounded-2xl border border-[#efefec] bg-[#fafaf7] p-2 hover:border-[#191a16]"
              >
                <img src={p.image} alt={p.imageAlt} className="aspect-square w-full object-contain" />
                <p className="mt-1 truncate text-xs font-bold">{p.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Preferences & Accessibility */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="space-y-4 rounded-3xl border border-[#e5e6e1] bg-white p-5">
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
              onChange={(e) => updatePreferences({ discreetDisplay: e.target.checked })}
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
              onChange={(e) => updatePreferences({ largeText: e.target.checked })}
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
              onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
              className="mt-1 h-5 w-5 shrink-0 accent-[#191a16]"
            />
          </label>
        </section>

        <section className="space-y-4 rounded-3xl border border-[#e5e6e1] bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <Ruler className="h-4 w-4" /> Find my size (device only)
          </h2>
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
                    sizeProfile: { ...state.preferences.sizeProfile, apparelSize: e.target.value },
                  })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
              >
                <option value="">Not set</option>
                {["XS", "S", "M", "L", "XL", "XXL"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold">
              Adult footwear (UK/India)
              <select
                value={state.preferences.sizeProfile.footwearUk}
                onChange={(e) =>
                  updatePreferences({
                    sizeProfile: { ...state.preferences.sizeProfile, footwearUk: e.target.value },
                  })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
              >
                <option value="">Not set</option>
                {["UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold">
              Kids age band
              <select
                value={state.preferences.sizeProfile.kidsAge}
                onChange={(e) =>
                  updatePreferences({
                    sizeProfile: { ...state.preferences.sizeProfile, kidsAge: e.target.value },
                  })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
              >
                <option value="">Not set</option>
                {["2–4Y", "4–6Y", "6–8Y", "8–10Y", "10–12Y"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        </section>
      </div>

      {/* Clear device demo data (shown clearly only as device-level control) */}
      {!authenticated && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5">
          <div>
            <h2 className="text-sm font-extrabold">Privacy &amp; local history controls</h2>
            <p className="text-xs text-[#5c5f58]">
              Clear browsing/recommendation history or reset local demo state on this browser.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                clearRecentlyViewed();
                clearSearchHistory();
              }}
              className="min-h-[42px] rounded-xl border border-[#d5d6d0] bg-white px-4 text-xs font-bold"
            >
              Clear recommendation history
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
                  Confirm reset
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
                <Trash2 className="h-4 w-4" /> Reset demo data
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
