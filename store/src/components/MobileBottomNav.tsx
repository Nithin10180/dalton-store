"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, LayoutGrid, ShoppingCart, User } from "lucide-react";
import { useStore } from "./StoreProvider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount, setCategoriesDrawerOpen, state } = useStore();

  // Hide on Product Detail and Checkout so a single bottom action bar owns that zone
  if (pathname.startsWith("/product/") || pathname.startsWith("/checkout")) {
    return null;
  }

  const itemCls = (active: boolean) =>
    `relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
      active ? "text-[#191a16]" : "text-[#5c5f58]"
    }`;

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="no-print fixed bottom-0 left-0 right-0 z-40 flex items-stretch border-t border-[#e5e6e1] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <Link href="/" className={itemCls(pathname === "/")}>
        <Home className="h-5 w-5" />
        <span>Home</span>
      </Link>
      <button
        type="button"
        onClick={() => setCategoriesDrawerOpen(true)}
        className={itemCls(pathname.startsWith("/category/"))}
      >
        <LayoutGrid className="h-5 w-5" />
        <span>Categories</span>
      </button>
      <Link href="/saved" className={itemCls(pathname === "/saved")}>
        <span className="relative">
          <Heart className="h-5 w-5" />
          {state.saved.length > 0 && (
            <span className="absolute -right-2 -top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-[#191a16] px-1 text-[9px] font-extrabold text-white">
              {state.saved.length}
            </span>
          )}
        </span>
        <span>Wishlist</span>
      </Link>
      <Link href="/cart" className={itemCls(pathname === "/cart")}>
        <span className="relative">
          <ShoppingCart className="h-5 w-5" />
          {cartCount > 0 && (
            <span className="absolute -right-2 -top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-[#ffda24] px-1 text-[9px] font-extrabold text-[#191a16]">
              {cartCount}
            </span>
          )}
        </span>
        <span>Cart</span>
      </Link>
      <Link
        href="/account"
        className={itemCls(
          pathname.startsWith("/account") || pathname.startsWith("/orders")
        )}
      >
        <User className="h-5 w-5" />
        <span>Account</span>
      </Link>
    </nav>
  );
}
