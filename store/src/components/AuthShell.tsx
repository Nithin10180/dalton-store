"use client";

import React from "react";
import Link from "next/link";
import { Package, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { BrandMark } from "./BrandMark";

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.01c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.97 10.97 0 0 1 5.77 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.35.78 1.05.78 2.12v3.14c0 .31.21.67.8.56C20.21 21.39 23.5 17.08 23.5 12 23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

export function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 21 21" className="h-4.5 w-4.5 shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  variant = "customer",
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  variant?: "customer" | "admin";
}) {
  const isAdmin = variant === "admin";
  return (
    <div className="mx-auto my-4 grid max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-[#e5e6e1] bg-white shadow-sm lg:my-8 lg:grid-cols-[minmax(0,1fr)_440px]">
      {/* Desktop brand panel */}
      <aside
        className={`hidden flex-col justify-between p-10 lg:flex ${
          isAdmin ? "bg-[#191a16] text-white" : "bg-[#ffda24] text-[#191a16]"
        }`}
      >
        <div>
          <Link href="/" className="inline-flex rounded-xl">
            <BrandMark compact={false} animated={false} />
          </Link>
          <p
            className={`mt-8 text-xs font-extrabold uppercase tracking-widest ${
              isAdmin ? "text-[#ffda24]" : "text-[#4e3e08]"
            }`}
          >
            {eyebrow}
          </p>
          <h2 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight">
            {isAdmin
              ? "Restricted operations & catalogue governance."
              : "1,050 verified finds across 21 departments."}
          </h2>
          <p
            className={`mt-3 text-sm leading-relaxed ${
              isAdmin ? "text-white/75" : "text-[#3d3106]"
            }`}
          >
            {isAdmin
              ? "Protected by server-verified database roles and optional authenticator-app MFA."
              : "Save wishlists, sync your shopping bag across devices, track orders, and unlock smart budget kits."}
          </p>
        </div>

        <ul className="space-y-3 text-sm font-bold">
          <li className="flex items-center gap-2.5">
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                isAdmin ? "bg-white/10 text-[#ffda24]" : "bg-[#191a16] text-[#ffda24]"
              }`}
            >
              <Package className="h-4 w-4" />
            </span>
            Order tracking &amp; digital receipts
          </li>
          <li className="flex items-center gap-2.5">
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                isAdmin ? "bg-white/10 text-[#ffda24]" : "bg-[#191a16] text-[#ffda24]"
              }`}
            >
              <Truck className="h-4 w-4" />
            </span>
            Free standard delivery from ₹499
          </li>
          <li className="flex items-center gap-2.5">
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                isAdmin ? "bg-white/10 text-[#ffda24]" : "bg-[#191a16] text-[#ffda24]"
              }`}
            >
              <Sparkles className="h-4 w-4" />
            </span>
            Smart coupon radar &amp; budget builder
          </li>
          <li className="flex items-center gap-2.5">
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                isAdmin ? "bg-white/10 text-[#ffda24]" : "bg-[#191a16] text-[#ffda24]"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
            Encrypted sign-in &amp; optional MFA
          </li>
        </ul>
      </aside>

      {/* Form card */}
      <div className="p-5 sm:p-8 lg:p-9">
        <div className="mb-4 lg:hidden">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5c5f58]">
            {eyebrow}
          </p>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#191a16]">
          {title}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#5c5f58]">{subtitle}</p>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
