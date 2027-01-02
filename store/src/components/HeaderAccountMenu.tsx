"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  Bell,
  ChevronDown,
  Heart,
  HelpCircle,
  LogOut,
  MapPin,
  Package,
  Shield,
  ShieldCheck,
  User,
} from "lucide-react";
import { extractFirstName, getUserInitials } from "@/lib/auth-ui";
import { useAuth } from "./AuthProvider";
import { useStore } from "./StoreProvider";

export function HeaderAccountMenu() {
  const { authenticated, user, isAdmin, signOut } = useAuth();
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const firstName = authenticated
    ? extractFirstName(user?.displayName, user?.email)
    : "Account";
  const initials = authenticated
    ? getUserInitials(user?.displayName, user?.email)
    : "";

  return (
    <div ref={wrapRef} className="relative hidden lg:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold text-[#191a16] hover:bg-[#f6f6f3]"
      >
        {authenticated && user?.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.displayName}
            className="h-6 w-6 rounded-full object-cover"
          />
        ) : authenticated ? (
          <span className="grid h-6 w-6 place-items-center rounded-full bg-[#191a16] text-[10.5px] font-extrabold text-[#ffda24]">
            {initials}
          </span>
        ) : (
          <User className="h-4 w-4 shrink-0" />
        )}
        <span className="max-w-[92px] truncate">{firstName}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-60 rounded-2xl border border-[#e5e6e1] bg-white p-2 shadow-xl"
        >
          {authenticated && user ? (
            <>
              <div className="mb-1.5 rounded-xl bg-[#fafaf7] px-3 py-2">
                <p className="truncate text-xs font-extrabold text-[#191a16]">
                  {user.displayName}
                </p>
                <p className="truncate text-[11px] text-[#5c5f58]">
                  {user.email ?? "Signed-in shopper"}
                </p>
              </div>
              <Link role="menuitem" href="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <User className="h-4 w-4" /> My profile
              </Link>
              <Link role="menuitem" href="/orders" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <Package className="h-4 w-4" /> My orders
              </Link>
              <Link role="menuitem" href="/saved" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <Heart className="h-4 w-4" /> Wishlist ({state.saved.length})
              </Link>
              <Link role="menuitem" href="/account/addresses" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <MapPin className="h-4 w-4" /> Saved addresses
              </Link>
              <Link role="menuitem" href="/notifications" onClick={() => setOpen(false)} className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <span className="inline-flex items-center gap-2">
                  <Bell className="h-4 w-4" /> Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#ffda24] px-1.5 py-0.5 text-[10px] font-extrabold text-[#191a16]">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link role="menuitem" href="/account#rewards" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <Award className="h-4 w-4" /> Rewards
              </Link>
              <Link role="menuitem" href="/account/security" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <ShieldCheck className="h-4 w-4" /> Security settings
              </Link>
              <Link role="menuitem" href="/help" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <HelpCircle className="h-4 w-4" /> Help &amp; support
              </Link>
              {isAdmin && (
                <Link role="menuitem" href="/admin" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg bg-[#191a16] px-3 py-2 text-xs font-extrabold text-[#ffda24]">
                  <Shield className="h-4 w-4" /> Admin dashboard
                </Link>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  void signOut();
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-[#efefec] px-3 py-2 text-xs font-extrabold text-[#9c3036] hover:bg-[#fff4f4]"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </>
          ) : (
            <>
              <Link
                role="menuitem"
                href="/account/login"
                onClick={() => setOpen(false)}
                className="flex min-h-[38px] items-center justify-center rounded-xl bg-[#ffda24] px-3 text-xs font-extrabold text-[#191a16] hover:bg-[#ffce00]"
              >
                Sign in
              </Link>
              <Link
                role="menuitem"
                href="/account/register"
                onClick={() => setOpen(false)}
                className="mt-1.5 flex min-h-[36px] items-center justify-center rounded-xl border border-[#e5e6e1] px-3 text-xs font-bold hover:bg-[#f6f6f3]"
              >
                Create account
              </Link>
              <div className="my-1.5 border-t border-[#efefec]" />
              <Link role="menuitem" href="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <User className="h-4 w-4" /> Guest profile &amp; rewards
              </Link>
              <Link role="menuitem" href="/notifications" onClick={() => setOpen(false)} className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <span className="inline-flex items-center gap-2">
                  <Bell className="h-4 w-4" /> Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#ffda24] px-1.5 py-0.5 text-[10px] font-extrabold text-[#191a16]">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link role="menuitem" href="/help" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold hover:bg-[#f6f6f3]">
                <HelpCircle className="h-4 w-4" /> Help &amp; support
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
