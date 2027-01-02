"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useStore } from "./StoreProvider";

export function Footer() {
  const { resetAllDemoData } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <footer className="no-print mt-12 border-t border-[#e5e6e1] bg-[#fafaf7] pb-24 lg:pb-10">
      <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6">
        <div className="grid grid-cols-2 gap-6 text-[13px] sm:grid-cols-4">
          <div>
            <h3 className="font-extrabold text-[#191a16]">Shop DALTON</h3>
            <ul className="mt-2.5 space-y-2 text-[#5c5f58]">
              <li>
                <Link href="/search" className="hover:underline">
                  All 1,050 products
                </Link>
              </li>
              <li>
                <Link href="/offers" className="hover:underline">
                  Coupons &amp; kits
                </Link>
              </li>
              <li>
                <Link href="/offers#budget" className="hover:underline">
                  Shop by budget
                </Link>
              </li>
              <li>
                <Link href="/smart-budget" className="hover:underline">
                  Smart Budget Builder
                </Link>
              </li>
              <li>
                <Link href="/complete-your-look" className="hover:underline">
                  Complete Your Look
                </Link>
              </li>
              <li>
                <Link href="/gift-finder" className="hover:underline">
                  Gift Finder
                </Link>
              </li>
              <li>
                <Link href="/collections/marvel" className="hover:underline">
                  Marvel collection
                </Link>
              </li>
              <li>
                <Link href="/collections/drops" className="hover:underline">
                  Anime &amp; Upcoming Drops
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="font-extrabold text-[#191a16]">Orders &amp; Account</h3>
            <ul className="mt-2.5 space-y-2 text-[#5c5f58]">
              <li>
                <Link href="/orders" className="hover:underline">
                  My orders
                </Link>
              </li>
              <li>
                <Link href="/saved" className="hover:underline">
                  Wishlist
                </Link>
              </li>
              <li>
                <Link href="/notifications" className="hover:underline">
                  Notifications
                </Link>
              </li>
              <li>
                <Link href="/account/security" className="hover:underline">
                  Security &amp; MFA
                </Link>
              </li>
              <li>
                <Link href="/account/addresses" className="hover:underline">
                  Addresses
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:underline">
                  Compare items
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="font-extrabold text-[#191a16]">Help &amp; Policies</h3>
            <ul className="mt-2.5 space-y-2 text-[#5c5f58]">
              <li>
                <Link href="/help" className="hover:underline">
                  Help &amp; support cases
                </Link>
              </li>
              <li>
                <Link href="/help#delivery" className="hover:underline">
                  Delivery zones
                </Link>
              </li>
              <li>
                <Link href="/help#returns" className="hover:underline">
                  Returns &amp; refunds
                </Link>
              </li>
              <li>
                <Link href="/help#privacy" className="hover:underline">
                  Privacy &amp; terms
                </Link>
              </li>
              <li>
                <Link href="/credits" className="hover:underline">
                  Photo credits &amp; licences
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:underline">
                  Admin console (demo)
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="font-extrabold text-[#191a16]">Demo Notice</h3>
            <p className="mt-2.5 text-xs leading-relaxed text-[#5c5f58]">
              Personal non-commercial portfolio demo. All prices, stock counts,
              offers, delivery zones, and orders are illustrative. Zero real money
              or fulfilment moves.
            </p>
            {confirmReset ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetAllDemoData();
                    setConfirmReset(false);
                  }}
                  className="rounded-lg bg-[#9c3036] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-[#d5d6d0] px-3 py-1.5 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="mt-3 text-xs font-bold underline underline-offset-2"
              >
                Reset local demo data
              </button>
            )}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e6e1] pt-5 text-xs text-[#5c5f58]">
          <span>DALTON • 21 departments • 1,050 verified local WebP photos</span>
          <div className="flex flex-wrap gap-3">
            <a href="/licenses/ABO-CC-BY-4.0.txt" className="hover:underline">
              ABO CC BY 4.0
            </a>
            <a href="/licenses/Plus-Jakarta-Sans.txt" className="hover:underline">
              Font licence
            </a>
            <a href="/licenses/Lucide.txt" className="hover:underline">
              Lucide licence
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
